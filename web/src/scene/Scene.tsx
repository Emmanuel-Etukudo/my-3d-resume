import { Suspense, useMemo, useRef, useEffect, type MutableRefObject } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import { EffectComposer, Bloom, DepthOfField, SMAA } from '@react-three/postprocessing'
import * as THREE from 'three'
import Env from './Env'
import { FOCUS_POINTS, FRAMES_PER_NODE } from '../data/focusPoints'
import { HERO_SCREEN, ENTRY_SCREENS, WORKS_SCREEN } from '../data/screens'
import { useStore } from '../store'

useGLTF.preload(`${import.meta.env.BASE_URL}models/me.glb`)

// Phone-screen images in camera-stop order: hero, one per résumé entry, works.
const SCREEN_URLS = [HERO_SCREEN, ...ENTRY_SCREENS, WORKS_SCREEN].map((u) => `${import.meta.env.BASE_URL}${u}`)
// Only the hero screenshot gates the loading screen; the rest load in the background after first paint
useTexture.preload(SCREEN_URLS[0])

// Screen textures: glTF UVs expect flipY=false; screenshots are sRGB.
function prepScreenTex(t: THREE.Texture) {
  t.flipY = false
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.needsUpdate = true
}

// Unlit two-texture crossfade for the `screen` mesh, so screenshots aren't darkened by scene lighting.
const SCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const SCREEN_FRAG = /* glsl */ `
  uniform sampler2D uA;
  uniform sampler2D uB;
  uniform float uMix;
  uniform float uBright;
  varying vec2 vUv;
  void main() {
    vec3 c = mix(texture2D(uA, vUv).rgb, texture2D(uB, vUv).rgb, uMix) * uBright;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`

// Focus anchors (focus-* empties in the glb), in résumé order; the list is the single source of truth, see data/focusPoints.ts
const POINTS = FOCUS_POINTS as readonly string[]
const M = POINTS.length // number of timeline nodes (= résumé entries), derived from the list, not hard-coded
const RESUME_FRAMES = M * FRAMES_PER_NODE // résumé frames: FRAMES_PER_NODE per node (node k → frame k·50)
const WORKS_ENTRANCE = 50 // frames for the works "entrance" (the gallery screen sliding up from the bottom)
const FPS = 24 // all clips share a 24fps timeline; the camera animation's total frames are read from the CameraAction clip at runtime (see totalFrames)
const NODE_LINE = 0.3 // node "arrival" line: an entry locks to its node when its top reaches this height of the viewport (30% from the top)

// Top/bottom gradient background sphere (wraps the camera); both colours adjustable
function GradientBackground() {
  // The glb camera's FOV is narrow (~23°), so only a thin band of the gradient is visible; steepness stretches that band into a full transition
  // Night (dark) and light palettes; the light one stays below the Bloom threshold so it doesn't haze.
  const palette = {
    dark: { top: '#1c2541', bottom: '#0d1321' },
    light: { top: '#c5cfe2', bottom: '#e2e7f0' },
  }
  const theme = useStore((s) => s.theme)
  const { top, bottom } = palette[theme]
  const steep = 1.4

  const uniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color() },
      uBottom: { value: new THREE.Color() },
      uSteep: { value: 1 },
    }),
    []
  )
  uniforms.uTop.value.set(top)
  uniforms.uBottom.value.set(bottom)
  uniforms.uSteep.value = steep

  return (
    <mesh scale={100}>
      <sphereGeometry args={[1, 32, 32]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={/* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={/* glsl */ `
          uniform vec3 uTop;
          uniform vec3 uBottom;
          uniform float uSteep;
          varying vec3 vDir;
          void main() {
            // Stretch around the horizon (y=0) by steepness so the full transition shows even with a narrow FOV
            float t = clamp(vDir.y * uSteep * 0.5 + 0.5, 0.0, 1.0);
            gl_FragColor = vec4(mix(uBottom, uTop, t), 1.0);
          }
        `}
      />
    </mesh>
  )
}

// All lights (HDRI environment + hemisphere + key/fill directional lights)
function Lights() {
  const c = {
    envIntensity: 0.85,
    hemiIntensity: 1.15,
    hemiSky: '#ffffff',
    hemiGround: '#404040',
    keyIntensity: 2.35,
    keyColor: '#ffd9c6',
    keyPos: [5, 8, 5] as [number, number, number],
    fillIntensity: 2.25,
    fillColor: '#9fc6ff',
    fillPos: [-5, 4, -4] as [number, number, number],
  }

  return (
    <>
      <Env
        intensity={c.envIntensity}
        rotationX={0}
        rotationY={0}
        rotationZ={0}
        asBackground={false}
        bgIntensity={0.4}
        bgBlur={0}
      />
      <hemisphereLight args={[c.hemiSky, c.hemiGround, c.hemiIntensity]} />
      <directionalLight
        position={c.keyPos}
        intensity={c.keyIntensity}
        color={c.keyColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
      />
      <directionalLight position={c.fillPos} intensity={c.fillIntensity} color={c.fillColor} />
    </>
  )
}

// me.glb: model + its own camera animation (scrubbed by scroll, one segment per stop) + auto-focus + eye-follow
function Man2({
  focusRef,
  frameRef,
  dofBokehRef,
  dofRangeRef,
}: {
  focusRef: MutableRefObject<THREE.Vector3>
  frameRef: MutableRefObject<number>
  dofBokehRef: MutableRefObject<number>
  dofRangeRef: MutableRefObject<number>
}) {
  const posX = 0
  const posY = 0.4
  const posZ = -0.7
  const scale = 2.25
  const rotationY = 0

  // mobilePullback: on mobile, pull the camera back along focus→camera by this factor (1 = unchanged, 1.2 = 20% further)
  // mobileTimelineShift: on mobile, shift the camera sideways during the timeline, as a fraction of view distance (+ = left, − = right, 0 = off)
  const cam = {
    damping: 0.1,
    dwell: 0.35,
    parallax: 4,
    parallaxEase: 0.1,
    mobilePullback: 1.2,
    mobileTimelineShift: 0.12,
  }

  const eye = {
    enabled: true,
    gain: 3,
    maxYaw: 15,
    maxPitch: 8,
    invertX: false,
    invertY: false,
    smooth: 0.44,
    crossEye: 45,
    crossRadius: 0.25,
  }

  // Phone screen. brightness < 1 keeps white UI just under the Bloom threshold (0.82) so it doesn't glow.
  // The crossfade to the next screenshot happens between fadeStart and fadeEnd of each scroll segment.
  const screenCfg = {
    brightness: 0.8,
    fadeStart: 0.3,
    fadeEnd: 0.7,
  }

  const get = useThree((s) => s.get)
  const { scene, animations } = useGLTF(`${import.meta.env.BASE_URL}models/me.glb`)
  const heroTex = useTexture(SCREEN_URLS[0]) as THREE.Texture
  // One slot per stop; every slot shows the hero until its own screenshot arrives
  const screenTex = useRef<THREE.Texture[]>(SCREEN_URLS.map(() => heroTex))

  // Load the other screenshots in the background. A separate LoadingManager keeps them out of
  // useProgress, so the loading screen doesn't wait for them.
  useEffect(() => {
    const loader = new THREE.TextureLoader(new THREE.LoadingManager())
    const byUrl = new Map<string, THREE.Texture>([[SCREEN_URLS[0], heroTex]])
    const loaded: THREE.Texture[] = []
    let cancelled = false
    SCREEN_URLS.forEach((url, i) => {
      const hit = byUrl.get(url)
      if (hit) {
        screenTex.current[i] = hit
        return
      }
      const tex = loader.load(url, (t) => {
        if (cancelled) return
        prepScreenTex(t)
        SCREEN_URLS.forEach((u, j) => u === url && (screenTex.current[j] = t))
      })
      byUrl.set(url, tex)
      loaded.push(tex)
    })
    return () => {
      cancelled = true
      loaded.forEach((t) => t.dispose())
    }
  }, [heroTex])

  // Screen material: unlit crossfade between two screenshots
  const screenMat = useMemo(() => {
    prepScreenTex(heroTex)
    return new THREE.ShaderMaterial({
      uniforms: {
        uA: { value: heroTex },
        uB: { value: heroTex },
        uMix: { value: 0 },
        uBright: { value: screenCfg.brightness },
      },
      vertexShader: SCREEN_VERT,
      fragmentShader: SCREEN_FRAG,
      toneMapped: false,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroTex])

  // Clone the model; collect eye objects, focus anchors, the glb camera, and per-anchor depth-of-field settings
  const { model, eyes, points, startPoint, glbCam, focusNode, dof } = useMemo(() => {
    const clone = scene.clone(true)
    const eyes: any[] = []
    const pmap: Record<string, any> = {}
    let startPoint: any = null
    let glbCam: any = null
    let focusNode: any = null
    clone.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
      if (o.isMesh && o.name === 'screen') {
        o.material = screenMat
        o.castShadow = false
        o.receiveShadow = false
      }
      if (o.isCamera) glbCam = o
      // Hero anchor: accepts the legacy name focus-start and the numbered name focus-0
      if (o.name === 'focus-start' || o.name === 'focus-0') startPoint = o
      if (o.name === 'focus-works') focusNode = o
      if (POINTS.includes(o.name)) pmap[o.name] = o
      if (/eye/i.test(o.name)) {
        // Smooth shading: recompute smooth vertex normals + turn off flatShading
        if (o.isMesh) {
          o.geometry.computeVertexNormals()
          const mats = Array.isArray(o.material) ? o.material : [o.material]
          mats.forEach((m: any) => {
            m.flatShading = false
            m.needsUpdate = true
          })
        }
        eyes.push({ obj: o, base: o.quaternion.clone(), x: o.position.x })
      }
    })
    // Left/right by local x: leftmost eye sx=-1, rightmost sx=+1, used for the cross-eye direction
    if (eyes.length > 1) {
      const xs = eyes.map((e) => e.x)
      const min = Math.min(...xs)
      const max = Math.max(...xs)
      const mid = (min + max) / 2
      eyes.forEach((e) => {
        e.sx = e.x < mid ? -1 : 1
      })
    } else {
      eyes.forEach((e) => (e.sx = 0))
    }
    const pts = POINTS.map((n) => pmap[n] || null)
    // Works anchor: prefer focus-works; if missing, reuse the last timeline node focus-M.
    const works = focusNode || pts[pts.length - 1] || null
    // Hero anchor: focus-start / focus-0; if neither exists, fall back to the first timeline node.
    const start = startPoint || pts[0] || null
    // Per-anchor depth-of-field params (written to userData/extras by intro3d exports): dofBokeh blur strength, dofFocusRange in-focus range,
    // dofEnabled toggle (off → effective bokeh 0). has=false (glb without these fields) → Post2 uses the global frame blend, unchanged.
    const ud = (o: any): any => o?.userData ?? {}
    const hasDofParams = [...pts, start, works].some((o) => ud(o).dofBokeh !== undefined)
    const effBokeh = (o: any): number => (ud(o).dofEnabled === false ? 0 : (ud(o).dofBokeh ?? 0))
    const effRange = (o: any): number => ud(o).dofFocusRange ?? 0
    return {
      model: clone,
      eyes,
      points: pts,
      startPoint: start,
      glbCam,
      focusNode: works,
      dof: {
        has: hasDofParams,
        bokeh: pts.map(effBokeh),
        range: pts.map(effRange),
        startBokeh: effBokeh(start),
        startRange: effRange(start),
        worksBokeh: effBokeh(works),
        worksRange: effRange(works),
      },
    }
  }, [scene, screenMat])

  // Total camera-animation frames: read from the CameraAction clip (falls back to the longest clip / default résumé + entrance + pan), not hard-coded.
  // Works segment = [RESUME_FRAMES, totalFrames]; its length depends on the glb (100 frames in the current me.glb).
  const totalFrames = useMemo(() => {
    const clips: any[] = animations || []
    const cam = clips.find((c: any) => c.name === 'CameraAction')
    const clip = cam || (clips.length ? clips.reduce((a, b) => (b.duration > a.duration ? b : a)) : null)
    return clip ? Math.round(clip.duration * FPS) : RESUME_FRAMES + 2 * WORKS_ENTRANCE
  }, [animations])

  // Animation mixer: attach every clip, then scrub each frame by setting time + update(0)
  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model])
  const actions = useRef<any[]>([])
  useEffect(() => {
    if (!animations || animations.length === 0) return
    mixer.stopAllAction()
    actions.current = animations.map((clip) => {
      const a = mixer.clipAction(clip)
      a.play()
      a.paused = true
      return { action: a, duration: clip.duration }
    })
    return () => {
      mixer.stopAllAction()
      actions.current = []
    }
  }, [mixer, animations])

  // Don't switch the active camera (post-processing CoC would cache the old camera's near/far and blur everything).
  // Instead, copy the glb camera's world transform + fov onto the default camera every frame.

  // Window-level mouse input (smouse is the eased value)
  const mouse = useRef({ x: 0, y: 0 })
  const smouse = useRef({ x: 0, y: 0 })
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1
      mouse.current.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  // Mobile / touch (no mouse to follow): disable eye-follow and keep the eyes' default orientation.
  // Detected as a coarse pointer or a narrow viewport (≤640px, the same breakpoint as the mobile styles).
  const isMobile = useRef(
    typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches === true ||
        window.innerWidth <= 640)
  )

  // Résumé anchor DOM elements (decide which segment is playing)
  const anchorEls = useRef<any>(null)
  // Works gallery DOM element (decides frames for the works entrance / pan)
  const galleryEl = useRef<any>(null)

  // Reused objects to avoid per-frame allocations
  const frameSmooth = useRef(0)
  const posA = useRef(new THREE.Vector3())
  const posB = useRef(new THREE.Vector3())

  const tmpEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))
  const tmpQuat = useRef(new THREE.Quaternion())
  const desiredQuat = useRef(new THREE.Quaternion())
  const tmpVec = useRef(new THREE.Vector3())

  // For copying the glb camera's world transform
  const camPos = useRef(new THREE.Vector3())
  const camQuat = useRef(new THREE.Quaternion())
  const camScl = useRef(new THREE.Vector3())
  const paraEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))
  const paraQuat = useRef(new THREE.Quaternion())

  useFrame((_, dt) => {
    const a = 1 - Math.pow(cam.damping, dt)

    // 1) Continuous index s from the résumé anchors (document coordinates):
    //    top of page s≈-1, first entry at the line s=0, second s=1 … last s=M-1
    if (!anchorEls.current) {
      anchorEls.current = POINTS.map((n) => document.querySelector(`[data-point="${n}"]`))
    }
    const els = anchorEls.current
    // Node dwell: remap each scroll segment so s holds still near a node (a pause),
    // then moves quickly to the next node mid-segment. Only the "scroll → s" pacing changes; the glb animation stays linear in s.
    const d = THREE.MathUtils.clamp(cam.dwell, 0, 0.49)
    const dwell = (t: number) => {
      if (d <= 0) return t
      if (t < d) return 0
      if (t > 1 - d) return 1
      return THREE.MathUtils.smoothstep((t - d) / (1 - 2 * d), 0, 1)
    }
    let sTarget = THREE.MathUtils.clamp(frameSmooth.current / FRAMES_PER_NODE - 1, -1, M - 1)
    if (els && els.length === M && els.every(Boolean)) {
      // Reference line at NODE_LINE of the viewport; anchors use each entry's top (the text, not its large bottom padding)
      const refLine = window.scrollY + window.innerHeight * NODE_LINE
      const tops = els.map((el: any) => el.getBoundingClientRect().top + window.scrollY)
      if (refLine <= tops[0]) {
        // Top → first entry fade-in: s=-1 (frame 0) at scrollY=0, s=0 when the first entry reaches the line
        const heroScroll = Math.max(1, tops[0] - window.innerHeight * NODE_LINE)
        sTarget = -1 + dwell(THREE.MathUtils.clamp(window.scrollY / heroScroll, 0, 1))
      } else if (refLine >= tops[M - 1]) {
        sTarget = M - 1
      } else {
        for (let i = 0; i < M - 1; i++) {
          if (refLine <= tops[i + 1]) {
            const t = (refLine - tops[i]) / Math.max(1, tops[i + 1] - tops[i])
            sTarget = i + dwell(t)
            break
          }
        }
      }
    }
    // 2) Frame driving: compute a "target frame" first (résumé and works share RESUME_FRAMES at the seam → continuous),
    //    then ease the final frame once — avoids the jumps caused by the old "smoothed s + raw rectTop" paths disagreeing.
    //    Résumé 0–RESUME_FRAMES (node i → (i+1)·50); works = entrance (screen slides in) + first-section pan, up to the last frame
    let frameTarget = THREE.MathUtils.clamp((sTarget + 1) * FRAMES_PER_NODE, 0, RESUME_FRAMES)
    let inWorks = false
    if (!galleryEl.current) galleryEl.current = document.querySelector('.wk-gallery')
    if (galleryEl.current) {
      const ih = window.innerHeight
      const rectTop = galleryEl.current.getBoundingClientRect().top
      const range = Math.max(0, galleryEl.current.offsetHeight - ih)
      if (rectTop < ih) {
        inWorks = true
        // Frame where the entrance ends (works screen fully covering): end of résumé + entrance frames, clamped to the total
        const entranceEnd = Math.min(RESUME_FRAMES + WORKS_ENTRANCE, totalFrames)
        if (rectTop > 0) {
          // Works screen slides from the bottom (rectTop=ih) to fully covering (rectTop=0): entrance frames
          const pA = THREE.MathUtils.clamp(1 - rectTop / ih, 0, 1)
          frameTarget = RESUME_FRAMES + (entranceEnd - RESUME_FRAMES) * pA
        } else {
          // Pinned; the first section slides in horizontally (pan across the preceding 100vw): entrance end → last frame, then hold
          // Vertical scroll maps 1:1 (px) to the pan; a 100vw pan = innerWidth px
          const scrolled = THREE.MathUtils.clamp(-rectTop, 0, range)
          const pB = THREE.MathUtils.clamp(scrolled / window.innerWidth, 0, 1)
          frameTarget = entranceEnd + (totalFrames - entranceEnd) * pB
        }
      }
    }
    // Easing fades with the target frame: normal smoothing ≤ RESUME_FRAMES; fades off during the entrance; a=1 afterwards (follows directly, no smoothing)
    const smoothOff = THREE.MathUtils.smoothstep(frameTarget, RESUME_FRAMES, RESUME_FRAMES + WORKS_ENTRANCE)
    const aEff = THREE.MathUtils.lerp(a, 1, smoothOff)
    frameSmooth.current += (frameTarget - frameSmooth.current) * aEff
    const frame = frameSmooth.current
    // All clips share the timeline: time = frame/FPS, each clamped to its own duration
    // (shorter clips hold their last frame; the CameraAction camera clip runs the full totalFrames)
    if (actions.current.length) {
      const t = frame / FPS
      for (const { action: act, duration } of actions.current) {
        act.time = Math.min(t, duration)
      }
      mixer.update(0)
    }
    if (frameRef) frameRef.current = frame

    // 2c) Phone screen: map the frame to a position along [hero, entry 1..M, works] and crossfade
    //     between the two neighbouring screenshots (works key = end of the works entrance).
    {
      const p =
        frame <= RESUME_FRAMES
          ? frame / FRAMES_PER_NODE
          : M + THREE.MathUtils.clamp((frame - RESUME_FRAMES) / WORKS_ENTRANCE, 0, 1)
      const tex = screenTex.current
      const i = THREE.MathUtils.clamp(Math.floor(p), 0, tex.length - 2)
      const u = screenMat.uniforms
      u.uA.value = tex[i]
      u.uB.value = tex[i + 1]
      u.uMix.value = THREE.MathUtils.smoothstep(p - i, screenCfg.fadeStart, screenCfg.fadeEnd)
    }

    // Continuous index for focusing in the résumé: derived back from the smoothed frame so focus stays in sync with the camera
    const s = THREE.MathUtils.clamp(frame / FRAMES_PER_NODE - 1, -1, M - 1)

    // 3) Auto-focus: in works, follow the glb's focus-works empty; in the résumé, interpolate between focus anchors
    //    (read world positions after mixer.update so they match the current frame)
    if (focusRef) {
      if (inWorks && focusNode) {
        focusNode.getWorldPosition(focusRef.current)
      } else if (s < 0 && startPoint && points[0]) {
        startPoint.getWorldPosition(posA.current)
        points[0].getWorldPosition(posB.current)
        focusRef.current.lerpVectors(posA.current, posB.current, THREE.MathUtils.clamp(s + 1, 0, 1))
      } else {
        const sc = THREE.MathUtils.clamp(s, 0, M - 1)
        const iA = Math.floor(sc)
        const iB = Math.min(iA + 1, M - 1)
        const f = sc - iA
        if (points[iA] && points[iB]) {
          points[iA].getWorldPosition(posA.current)
          points[iB].getWorldPosition(posB.current)
          focusRef.current.lerpVectors(posA.current, posB.current, f)
        }
      }
    }

    // 3b) Depth of field: if the glb has per-anchor params (intro3d export), interpolate bokeh/focusRange between neighbouring anchors
    //     and write them to refs for Post2 to use directly; without params, write the sentinel -1 → Post2 uses the global frame blend.
    if (dofBokehRef && dofRangeRef) {
      if (!dof.has) {
        dofBokehRef.current = -1
      } else {
        const sample = (arr: number[], sv: number, wv: number): number => {
          if (inWorks) return wv
          if (s < 0) return THREE.MathUtils.lerp(sv, arr[0] ?? sv, THREE.MathUtils.clamp(s + 1, 0, 1))
          const sc = THREE.MathUtils.clamp(s, 0, M - 1)
          const iA = Math.floor(sc)
          const iB = Math.min(iA + 1, M - 1)
          return THREE.MathUtils.lerp(arr[iA] ?? 0, arr[iB] ?? 0, sc - iA)
        }
        dofBokehRef.current = sample(dof.bokeh, dof.startBokeh, dof.worksBokeh)
        // focusRange is scaled to world units by the model group's scale (the scene is scaled up, so the in-focus range must scale too).
        dofRangeRef.current = sample(dof.range, dof.startRange, dof.worksRange) * scale
      }
    }

    // 2b) Copy the glb camera's world transform to the default camera, and orbit it around the focus for mouse parallax (focus stays put on screen)
    const camera: any = get().camera
    if (glbCam && camera.isPerspectiveCamera) {
      glbCam.updateWorldMatrix(true, false)
      glbCam.matrixWorld.decompose(camPos.current, camQuat.current, camScl.current)
      // Mouse easing: approaches the target value asymptotically
      const me = 1 - Math.pow(cam.parallaxEase, dt)
      smouse.current.x += (mouse.current.x - smouse.current.x) * me
      smouse.current.y += (mouse.current.y - smouse.current.y) * me
      const ax = THREE.MathUtils.degToRad(cam.parallax)
      paraEuler.current.set(-smouse.current.y * ax, -smouse.current.x * ax, 0)
      paraQuat.current.setFromEuler(paraEuler.current)
      // Rotate the camera position around the focus + rotate its orientation with it → the focus stays still, only the surroundings shift
      tmpVec.current
        .copy(camPos.current)
        .sub(focusRef.current)
        .applyQuaternion(paraQuat.current)
      // On mobile, pull back along focus→camera: the focus keeps its screen position, the subject gets smaller with more space around it
      if (isMobile.current) tmpVec.current.multiplyScalar(cam.mobilePullback)
      tmpVec.current.add(focusRef.current)
      camera.position.copy(tmpVec.current)
      camera.quaternion.multiplyQuaternions(paraQuat.current, camQuat.current)
      // On mobile during the timeline, shift the camera left so the subject sits clear of the full-width text.
      // Weight: fades in from the hero (s: -0.8→0.3), fades out into works with smoothOff → no jumps.
      if (isMobile.current && cam.mobileTimelineShift !== 0) {
        const tlWeight = THREE.MathUtils.smoothstep(s, -0.8, 0.3) * (1 - smoothOff)
        if (tlWeight > 0) {
          // translateX moves along local +X (screen right); negative → camera moves left
          const dist = camera.position.distanceTo(focusRef.current)
          camera.translateX(-dist * cam.mobileTimelineShift * tlWeight)
        }
      }
      if (camera.fov !== glbCam.fov) {
        camera.fov = glbCam.fov
        camera.updateProjectionMatrix()
      }
    }

    // 4) Eye-follow (screen projection with the active camera); skipped on mobile / touch
    if (!eye.enabled || eyes.length === 0 || isMobile.current) return
    const sx = eye.invertX ? -1 : 1
    const sy = eye.invertY ? -1 : 1

    let ax = 0
    let ay = 0
    for (const e of eyes) {
      e.obj.getWorldPosition(tmpVec.current).project(camera)
      ax += tmpVec.current.x
      ay += tmpVec.current.y
    }
    ax /= eyes.length
    ay /= eyes.length

    const mx = mouse.current.x - ax
    const my = mouse.current.y - ay
    const yawBase = sx * mx * THREE.MathUtils.degToRad(eye.maxYaw) * eye.gain
    const pitch = sy * -my * THREE.MathUtils.degToRad(eye.maxPitch) * eye.gain

    const dist = Math.hypot(mx, my)
    const convWeight = THREE.MathUtils.clamp(1 - dist / eye.crossRadius, 0, 1)
    const convRad = THREE.MathUtils.degToRad(eye.crossEye) * convWeight

    for (const e of eyes) {
      const yaw = yawBase - e.sx * convRad
      tmpEuler.current.set(pitch, yaw, 0)
      tmpQuat.current.setFromEuler(tmpEuler.current)
      desiredQuat.current.copy(tmpQuat.current).multiply(e.base)
      e.obj.quaternion.slerp(desiredQuat.current, eye.smooth)
    }
  })

  return (
    <group
      position={[posX, posY, posZ]}
      rotation={[0, (rotationY * Math.PI) / 180, 0]}
      scale={scale}
    >
      <primitive object={model} />
    </group>
  )
}

// Post-processing: DepthOfField → Bloom → SMAA.
// DoF focus follows focusRef every frame (auto-focus); between the first and last nodes the in-focus range and blur use the focus* values.
function Post2({
  focusRef,
  frameRef,
  dofBokehRef,
  dofRangeRef,
}: {
  focusRef: MutableRefObject<THREE.Vector3>
  frameRef: MutableRefObject<number>
  dofBokehRef: MutableRefObject<number>
  dofRangeRef: MutableRefObject<number>
}) {
  const theme = useStore((s) => s.theme)
  // Depth of field is off on touch devices: on some Android GPUs low-precision depth makes the
  // in-focus/blurred boundary show as a hard diagonal line with speckles across the phone. On a phone the
  // background is a flat gradient and the phone stays in focus anyway, so the effect added little there.
  const touch = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true,
    []
  )
  const post = {
    bloomIntensity: 0.6,
    bloomThreshold: 0.82, // light mode uses bloomThresholdLight so the bright background doesn't glow
    bloomThresholdLight: 0.95,
    dof: !touch,
    startBokeh: 7.4,
    startRange: 2.0,
    // Résumé stops keep the same wide focus as the hero: the phone is angled and seen from further
    // back than the original character, and a narrow range blurred the screenshots.
    focusBokeh: 7.4,
    focusRange: 2.0,
    startBlendFrame: 48,
    endBlendFrame: RESUME_FRAMES - 50, // near the last node, return to the "start" depth-of-field values (RESUME_FRAMES − 50)
  }

  const dofRef = useRef<any>(null)
  useFrame(() => {
    const e = dofRef.current
    if (!e) return
    if (e.target && focusRef) e.target.copy(focusRef.current)
    // Weight w=1 uses the "start" values, w=0 the "focus" values.
    // At the start (f→0) and the last node (f→RESUME_FRAMES) use the start values; nodes in between use the focus values.
    const f = frameRef ? frameRef.current : 0
    const wStart = 1 - THREE.MathUtils.smoothstep(f, 0, post.startBlendFrame)
    const wEnd = THREE.MathUtils.smoothstep(f, post.endBlendFrame, RESUME_FRAMES)
    const w = Math.max(wStart, wEnd)
    if (dofBokehRef && dofBokehRef.current >= 0) {
      // glb has per-anchor depth-of-field params (intro3d export): use them directly (bokeh=0 turns depth of field off at that anchor).
      e.bokehScale = dofBokehRef.current
      if (e.cocMaterial) e.cocMaterial.focusRange = Math.max(1e-4, dofRangeRef ? dofRangeRef.current : post.focusRange)
    } else {
      // glb without per-anchor params: use the global frame-blend values.
      e.bokehScale = THREE.MathUtils.lerp(post.focusBokeh, post.startBokeh, w)
      if (e.cocMaterial) e.cocMaterial.focusRange = THREE.MathUtils.lerp(post.focusRange, post.startRange, w)
    }
  })

  return (
    <EffectComposer multisampling={0} stencilBuffer={false} depthBuffer>
      {(post.dof ? (
        <DepthOfField
          ref={dofRef}
          target={[0, 1.3, 0]}
          worldFocusRange={post.focusRange}
          bokehScale={post.focusBokeh}
          height={480}
        />
      ) : null) as any}
      <Bloom
        mipmapBlur
        intensity={post.bloomIntensity}
        luminanceThreshold={theme === 'light' ? post.bloomThresholdLight : post.bloomThreshold}
        luminanceSmoothing={0.3}
      />
      <SMAA />
    </EffectComposer>
  )
}

// Scene root: shows me.glb (camera driven by the glb animation + scroll)
export default function Scene() {
  const focusRef = useRef(new THREE.Vector3(0, 1.3, 0))
  const frameRef = useRef(0)
  // Per-anchor depth of field (carried by intro3d-exported glbs): Man2 writes every frame, Post2 reads. dofBokeh=-1 means no params → Post2 uses the global blend.
  const dofBokehRef = useRef(-1)
  const dofRangeRef = useRef(0.15)
  return (
    <>
      <GradientBackground />

      <Suspense fallback={null}>
        <Lights />
        <Man2 focusRef={focusRef} frameRef={frameRef} dofBokehRef={dofBokehRef} dofRangeRef={dofRangeRef} />
      </Suspense>

      <Post2 focusRef={focusRef} frameRef={frameRef} dofBokehRef={dofBokehRef} dofRangeRef={dofRangeRef} />
    </>
  )
}

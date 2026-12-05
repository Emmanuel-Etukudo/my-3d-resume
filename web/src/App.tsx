import { Suspense, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import * as THREE from 'three'
import Scene from './scene/Scene'
import NoiseOverlay from './ui/NoiseOverlay'
import Resume from './ui/Resume'
import Works from './ui/Works'
import LoadingScreen from './ui/LoadingScreen'
import GLBoundary from './ui/GLBoundary'
import StaticStage from './ui/StaticStage'
import { hasWebGL } from './webgl'
import { useStore } from './store'

function Backdrop() {
  // Click on empty space to close the detail view
  const setActive = useStore((s) => s.setActive)
  return (
    <mesh position={[0, 0, -40]} onClick={() => setActive(null)}>
      <planeGeometry args={[600, 300]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}

const COPY = {
  title: 'About Etukz',
  paragraphs: [
    "I'm Emmanuel (Etukz), a mobile engineer shipping regulated fintech and real-money gaming apps across multiple markets, from first build to App Store and Play Store approval.",
  ],
}

const CONTACT_LINKS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/emmanuel-etukudo-aa1078151/' },
  { label: 'GitHub', href: 'https://github.com/Emmanuel-Etukudo' },
  { label: 'Behance', href: 'https://www.behance.net/jeezboyetukudo' },
  { label: 'Email', href: 'mailto:etukzbong@gmail.com' },
]

function Hero({ cueOpacity }: { cueOpacity: MotionValue<number> }) {
  const { title, paragraphs } = COPY
  const aboutRef = useRef(null)
  // Driven by page scroll rather than the intro's position, so the intro is always sharp at the top of the
  // page however tall it is: progress goes 0 → 1 over the first 60% of a viewport of scrolling.
  const { scrollY } = useScroll()
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const scrollYProgress = useTransform(scrollY, [0, vh * 0.6], [0, 1])
  // Fully faded and blurred halfway through (progress 0.5)
  const blur = useTransform(scrollYProgress, [0, 0.5], ['blur(0px)', 'blur(16px)'])
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0])
  // Parallax: the title rises faster and its letter-spacing widens; the body rises a little slower
  const titleY = useTransform(scrollYProgress, [0, 1], [0, -96])
  const bodyY = useTransform(scrollYProgress, [0, 1], [0, -52])
  const titleSpacing = useTransform(scrollYProgress, [0, 1], ['0.01em', '0.42em'])
  return (
    <section className="hero">
      <motion.div className="about" lang="en" ref={aboutRef} style={{ filter: blur, opacity }}>
        {/* Entrance animation lives on the inner element so its fill doesn't lock opacity and override the outer scroll opacity */}
        <div className="about-intro">
          <motion.h1 className="about-title" style={{ y: titleY, letterSpacing: titleSpacing }}>
            {title}
          </motion.h1>
          {paragraphs.map((p, i) => (
            <motion.p key={i} className="about-body" style={{ y: bodyY }}>
              {p}
            </motion.p>
          ))}
          <motion.p className="about-links" style={{ y: bodyY }}>
            {CONTACT_LINKS.map((l) => (
              <a
                key={l.label}
                className="about-link"
                href={l.href}
                {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                {l.label}
              </a>
            ))}
          </motion.p>
        </div>
      </motion.div>
      <motion.div className="scroll-cue" style={{ opacity: cueOpacity }} aria-hidden="true">
        <span className="scroll-cue-label">SCROLL</span>
        <span className="scroll-cue-track">
          <span className="scroll-cue-dot" />
        </span>
      </motion.div>
    </section>
  )
}

const SUN = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)
const MOON = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
)

// Night / Day switch: a hairline segmented control in the hero frame's style (square corners, small
// letter-spaced capitals). Stays fixed after the frame fades out, so the theme can be changed anywhere.
function ThemeToggle() {
  const theme = useStore((s) => s.theme)
  const setTheme = useStore((s) => s.setTheme)
  const options = [
    { value: 'dark', label: 'Night', icon: MOON },
    { value: 'light', label: 'Day', icon: SUN },
  ] as const
  return (
    <div className="theme-toggle" role="group" aria-label="Colour theme">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={theme === o.value ? 'is-on' : undefined}
          aria-pressed={theme === o.value}
          onClick={() => setTheme(o.value)}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export default function App() {
  const theme = useStore((s) => s.theme)
  // 3D only where WebGL works; otherwise (or if the canvas fails at runtime) a static stage, no loading screen
  const [gl3d, setGl3d] = useState(hasWebGL)
  const { scrollY } = useScroll()
  // Works overlay: progress from the works section's top entering at the viewport bottom to mid-viewport; drives the 3D darken + blur
  const worksRef = useRef(null)
  const { scrollYProgress: worksProgress } = useScroll({
    target: worksRef,
    offset: ['start end', 'start center'],
  })
  // Works overlay fades in with scroll; its colour comes from the theme (.stage-fog in styles.css)
  const fogOpacity = worksProgress
  const fogBlur = useTransform(worksProgress, [0, 1], ['blur(0px)', 'blur(10px)'])
  // Scroll darken: dim the 3D scene after leaving the hero so the résumé text stays readable
  const scrimOpacity = useTransform(scrollY, [0, 520], [0, 0.4])
  // The hero scroll cue fades out with it
  const cueOpacity = useTransform(scrollY, [0, 160], [1, 0])
  // Hero bottom gradient: fades out once scrolling starts
  const heroGradientOpacity = useTransform(scrollY, [0, 240], [1, 0])
  // Frosted right rail: fades in on entering the résumé (the hero isn't frosted)
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const railOpacity = useTransform(scrollY, [vh * 0.5, vh * 1.1], [0, 1])
  // Hero decorative frame / corner marks: fade out on scroll
  const heroChromeOpacity = useTransform(scrollY, [0, 280], [1, 0])

  return (
    <>
      {gl3d ? (
        <>
          {/* Loading mask: covers the screen until the model has fully loaded, then fades out */}
          <LoadingScreen />

          {/* Fixed 3D background */}
          <div className="scene-bg">
            <GLBoundary onError={() => setGl3d(false)}>
              <Canvas
                shadows={{ type: THREE.PCFShadowMap }}
                dpr={[1, 1.5]}
                camera={{ position: [0, 5, 19], fov: 39, near: 0.1, far: 500 }}
                gl={{
                  antialias: false,
                  stencil: false,
                  depth: true,
                  toneMapping: THREE.ACESFilmicToneMapping,
                }}
              >
                <color attach="background" args={[theme === 'light' ? '#ecf0f7' : '#0a0e16']} />
                <Suspense fallback={null}>
                  <Backdrop />
                  <Scene />
                </Suspense>
              </Canvas>
            </GLBoundary>
          </div>
        </>
      ) : (
        <StaticStage />
      )}

      {/* Scroll darken overlay */}
      <motion.div className="scrim" style={{ opacity: scrimOpacity }} aria-hidden="true" />

      {/* Fixed works overlay: darken only (halved); blur commented out for now */}
      <motion.div
        className="stage-fog"
        style={{ opacity: fogOpacity /* , backdropFilter: fogBlur, WebkitBackdropFilter: fogBlur */ }}
        aria-hidden="true"
      />

      {/* Fixed frosted right rail (fades in at the résumé) */}
      <motion.div className="glass-rail" style={{ opacity: railOpacity }} aria-hidden="true" />

      {/* Hero bottom gradient, fades out on scroll — commented out for now to compare */}
      {/* <motion.div
        className="hero-gradient"
        style={{ opacity: heroGradientOpacity }}
        aria-hidden="true"
      /> */}

      {/* Hero decoration: hairline inner frame + four corner marks + corner metadata (fades out on scroll) */}
      <motion.div className="hero-chrome" style={{ opacity: heroChromeOpacity }} aria-hidden="true">
        <div className="hero-frame" />
        <span className="hero-mark tl">+</span>
        <span className="hero-mark tr">+</span>
        <span className="hero-mark bl">+</span>
        <span className="hero-mark br">+</span>
        <div className="hero-meta hm-tl">
          <span className="hm-name">Emmanuel Etukudo</span>
          <span>Mobile Engineer</span>
        </div>
        <div className="hero-meta hm-tr">Portfolio — 2026</div>
        <div className="hero-meta hm-bl">React Native · Flutter · Kotlin</div>
        <div className="hero-meta hm-right">Based in Ibadan, Nigeria</div>
      </motion.div>

      <ThemeToggle />

      {/* Full-screen film-grain overlay (multiply blend); its own WebGL canvas, so it's skipped without WebGL */}
      {gl3d && (
        <GLBoundary>
          <NoiseOverlay />
        </GLBoundary>
      )}

      {/* Scrollable content */}
      <main className="content">
        <Hero cueOpacity={cueOpacity} />
        <Resume />
        <Works innerRef={worksRef} />
        <footer className="site-credits">
          <p>© {new Date().getFullYear()} Emmanuel Etukudo</p>
          <p>
            3D phone:{' '}
            <a href="https://skfb.ly/owJHu" target="_blank" rel="noopener noreferrer">
              “Low Poly Mobile Phone”
            </a>{' '}
            by kimmy.k, licensed under{' '}
            <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
              CC BY 4.0
            </a>
            ; modified.
          </p>
          <p>
            Built on{' '}
            <a href="https://github.com/dayinji/sen-3d-resume" target="_blank" rel="noopener noreferrer">
              sen-3d-resume
            </a>{' '}
            by Sen Zheng (MIT).
          </p>
        </footer>
      </main>
    </>
  )
}

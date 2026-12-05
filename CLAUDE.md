# CLAUDE.md

Conventions for **AI coding assistants** working in this repo. It's a **scroll-driven 3D portfolio** built on **React Three Fiber + TypeScript**: a fixed 3D background (a phone whose screen shows app screenshots, with the camera moving around it as you scroll) plus scrollable HTML content in front (About → résumé → works). `README.md` explains usage for humans; this file adds the collaboration gotchas without repeating it. The code started as a fork of [sen-3d-resume](https://github.com/dayinji/sen-3d-resume) (MIT).

## Repo layout (read this first)

- **[`web/`](web)** — the front-end app (every code convention in this file lives here).
- **[`blender/`](blender)** — `phone.glb` (source model, CC BY — keep it untouched) and `build_me.py`, the headless script that generates `web/public/models/me.glb`.
- `screens-src/` — full-size screenshot originals (git-ignored); optimised copies live in `web/public/images/screens/`.

**Every code / asset path below is relative to `web/`** (e.g. `src/App.tsx` means `web/src/App.tsx`), and npm commands run inside `web/`; docs like `LICENSE` / `NOTICE` / `CLAUDE.md` sit at the repo root.

## Commands

```bash
cd web             # all front-end commands run inside web/
npm install
npm run dev        # dev server at http://localhost:5173 (vite)
npm run build      # type-check + bundle to dist/
npm run preview    # preview the build output
npm run typecheck  # type-check only (tsc -b)
npm run lint       # ESLint (lightweight; `any` in the scene is allowed)
npm run format     # Prettier (config in .prettierrc: single quotes, no semicolons, 110 cols)
npm run format:check

# regenerate the 3D model (repo root)
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/build_me.py [-- --preview DIR]
# re-render the hero lock screen (from web/)
bash scripts/lockscreen/render.sh
```

No tests. After editing, run `npm run format`, `npm run typecheck` and `npm run lint`, and verify visually in the browser via `npm run dev`.

## Architecture

- **Pure front-end SPA**: `index.html` → `src/main.tsx` → `src/App.tsx` (one fixed `<Canvas>` 3D background + a scrollable HTML overlay). No backend, no router.
- **3D background**: `src/scene/Scene.tsx` — loads `public/models/me.glb` and scrubs its camera animation with scroll (one segment per résumé entry), with auto-focus depth of field. The `screen` mesh gets an unlit two-texture material that crossfades between screenshots per stop. Lighting comes from `src/scene/Env.tsx` (`public/textures/env.hdr` as IBL).
- **Scroll content**: `Hero` in `App.tsx` (copy in `COPY`, links in `CONTACT_LINKS`) → `src/ui/Resume.tsx` (timeline) → `src/ui/Works.tsx` (works gallery + detail modal) → credits footer.
- **Overlays**: `LoadingScreen`, `NoiseOverlay` (film grain), scroll scrim / frosted right rail / hero frame (all in `App.tsx`), `ThemeToggle`.
- **Global state**: `src/store.ts` (zustand) — includes `theme` ('dark' | 'light'); `index.html` applies the saved theme before first paint.

## TypeScript conventions

`strict` is on. `App` / `ui` / `data` / `store` are fully typed; the imperative Three.js code in `Scene.tsx` (the `traverse` callback, glb camera objects, DOM refs, etc.) is loosened with a few `any`s — follow that style, don't hard-type the 3D internals just to eliminate `any`. Make sure `npm run typecheck` passes after edits.

## Look and theme

- **Colours** are CSS variables in `src/styles.css` (`--ink-rgb`, `--bg-rgb`, `--surface-rgb`, `--accent-rgb` + derived vars). Night (dark) is the default `:root`; `:root[data-theme='light']` overrides. Use `rgba(var(--ink-rgb), a)` etc. — **don't add hard-coded colours**, or light mode breaks.
- **3D tunables** are plain constants at the top of the relevant component in `Scene.tsx` (gradient `palette`, `cam`, `screenCfg`, `post` incl. bloom thresholds per theme). Light-mode background colours must stay below the Bloom threshold or the whole background glows.
- **Fonts**: Inter (`--font-body`) and Space Grotesk (`--font-display`), self-hosted via Fontsource imports in `main.tsx`.

## Résumé ↔ camera stops ↔ screenshots

Three lists must have the same length and order (newest → oldest; the camera stops are just angles, so reordering content needs no Blender change):

1. `src/ui/Resume.tsx` — `RESUME.entries`
2. `src/data/focusPoints.ts` — `FOCUS_POINTS` (`focus-1` … `focus-N`)
3. `src/data/screens.ts` — `ENTRY_SCREENS` (plus `HERO_SCREEN` / `WORKS_SCREEN`)

Changing the count also means adding/removing a stop in `blender/build_me.py` (`STOPS`, `N_ENTRIES`) and regenerating `me.glb`. Dev builds warn in the console if the lists disagree.

## The me.glb contract

`Scene.tsx` looks objects up **by name**; whatever is missing, that feature breaks. `build_me.py` produces all of them:

- **Camera + clip `CameraAction`** (24fps). Frame `0` = hero; frame `50·k` = timeline node k; the **last frame** = works. Total frames are read at runtime.
- **`focus-0`** (or legacy `focus-start`) — hero focus anchor; **`focus-1…N`** — one per entry; **`focus-works`** — optional works anchor.
- **`screen`** — the display mesh, UVs filling 0–1 upright; textures use `flipY = false`.
- (Eye-follow code remains from the original project but is inactive: there's no mesh named `eye`.)

Screenshots: portrait WebP 720×1412, centre-cropped to the screen's 1:1.96 shape.

## Works content system

- **List**: `src/data/works.ts` (still bilingual and still the original project's placeholder content — due to be replaced). `Works.tsx` only renders it.
- **Detail**: one `src/content/works/<slug>.md` per work (frontmatter + markdown, spec in `src/data/workDocs.ts`), linked via `slug`. Without a matching md, the detail falls back to a shared placeholder.
- **Media**: `public/works/<slug>/`, referenced from md with `/works/...` paths. `public/works/` is git-ignored except `covers/`.

## Rendering pipeline notes

- Post-processing in `Scene.tsx`'s `<EffectComposer>`: DepthOfField → Bloom → SMAA; order affects compositing.
- Shadows: the Canvas uses `shadows={PCFShadowMap}`; meshes `castShadow / receiveShadow` (not the screen).
- `base: './'` (`vite.config.ts`): relative asset paths, deployable to any subdirectory; runtime public assets are joined with `import.meta.env.BASE_URL`.

## Content and licensing

Personal content (name, résumé, screenshots, write-ups, lock screen) is not MIT — see `NOTICE`. The phone model is CC BY 4.0 and must stay credited (footer in `App.tsx`, `NOTICE`, `README.md`). Keep Sen Zheng's copyright line in `LICENSE` as MIT requires.

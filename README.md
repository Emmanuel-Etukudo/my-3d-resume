# Etukz — 3D portfolio

Scroll-driven 3D portfolio of **Emmanuel Etukudo (Etukz)**, mobile engineer (React Native, Flutter, Kotlin).
A 3D phone sits behind the page; as you scroll, the camera moves around it and its screen shows the app
from each résumé entry. Night theme by default, with a light mode toggle.

Built with React Three Fiber + TypeScript + Vite, on top of
[sen-3d-resume](https://github.com/dayinji/sen-3d-resume) by Sen Zheng (MIT).

## Run it

```bash
cd web
npm install
npm run dev        # http://localhost:5173 (Node 20+)
npm run build      # type-check + bundle to web/dist
npm run lint
```

## Deploy

Hosted on **Cloudflare Pages**, connected to this GitHub repo: every push to `main` goes live and other
branches get preview URLs. Build settings in the Cloudflare dashboard:

| Setting | Value |
| --- | --- |
| Root directory | `web` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Environment variable | `NODE_VERSION` = `20` |

The build is a plain static site with relative paths (`base: './'`), so any static host works.

### Caching

`web/public/_headers` sets how long browsers keep files:

- **Always fresh:** `index.html`, and everything Vite builds (JS, CSS, fonts). A built file's name includes a
  hash of its content, so any change gives it a new name; and all text (hero copy, résumé, works list, write-ups) is bundled into the JS,
  so content edits show up immediately after a deploy.
- **Cached for a day:** `/models/`, `/textures/`, `/images/`, `/works/` (the phone model, lighting map,
  screenshots, covers and work media). Returning visitors may see the old version of a replaced file for
  up to a day; first-time visitors always get the new one.

If an image or model change must show at once, **save it under a new file name** (and update the path),
or lower `max-age` in `_headers`.

## How the pieces fit

| What | Where |
| --- | --- |
| Hero copy, contact links, theme toggle | `web/src/App.tsx` |
| Résumé entries (oldest → newest) | `web/src/ui/Resume.tsx` |
| Screenshot shown at each stop | `web/src/data/screens.ts` → `web/public/images/screens/` |
| Camera-stop names (one per entry) | `web/src/data/focusPoints.ts` |
| Works section | `web/src/data/works.ts`, `web/src/content/works/*.md` |
| 3D scene, screen material, look constants | `web/src/scene/Scene.tsx` |
| Colours and fonts (theme variables) | `web/src/styles.css` |

The number of résumé entries, `FOCUS_POINTS` and `ENTRY_SCREENS` must match.

### The 3D model (`web/public/models/me.glb`)

Generated from `blender/phone.glb` by a headless Blender script — no Blender UI needed:

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/build_me.py
# optional: render one preview PNG per camera stop
... --python blender/build_me.py -- --preview /tmp/previews
```

Camera angles, phone size and case colour are constants at the top of `blender/build_me.py` (`STOPS`,
`N_ENTRIES`, `CASE_COLOR`). The script prints the `FOCUS_POINTS` list to paste into `focusPoints.ts`.

### The hero lock screen

`web/scripts/lockscreen/lockscreen.html` is rendered to `web/public/images/screens/hero.webp`:

```bash
cd web && bash scripts/lockscreen/render.sh   # needs Google Chrome + ffmpeg
```

### App screenshots

Portrait WebP, 720×1412 (the 3D screen's 1:1.96 shape), centre-cropped. Full-size originals live in
`screens-src/` (git-ignored).

## Credits & license

- Code: MIT — see [`LICENSE`](LICENSE). Personal content is not covered; see [`NOTICE`](NOTICE).
- 3D phone: "Low Poly Mobile Phone" (https://skfb.ly/owJHu) by kimmy.k, licensed under
  [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Modified.
- Fonts: Inter and Space Grotesk (SIL OFL), via Fontsource.

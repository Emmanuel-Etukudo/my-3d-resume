// Screenshots shown on the 3D phone's `screen` mesh, keyed to the camera stops.
// Files live in public/images/screens/ — portrait WebP, 720×1412 (the screen's ~1:1.96 shape),
// centre-cropped from the originals in /screens-src (git-ignored).
//
// ENTRY_SCREENS[k] shows at résumé stop k (FOCUS_POINTS[k]) — keep it the same length and order
// as FOCUS_POINTS and Resume.tsx's entries. Scene.tsx crossfades between neighbours while scrolling.
import { FOCUS_POINTS } from './focusPoints'

export const HERO_SCREEN = 'images/screens/hero.webp'

export const ENTRY_SCREENS: readonly string[] = [
  'images/screens/6-whallex.webp', // Whallex
  'images/screens/5-choplife.webp', // ChopLife Gaming
  'images/screens/4-alma.webp', // Msameson — Alma
  'images/screens/3-easyshare.webp', // EasyShare
  'images/screens/2-siyonna.webp', // Summa Logix — Siyonna
  'images/screens/1-tournamenteer.webp', // University of Ibadan — thesis app
]

export const WORKS_SCREEN = HERO_SCREEN

if (import.meta.env.DEV && ENTRY_SCREENS.length !== FOCUS_POINTS.length) {
  console.warn(
    `[screens] ENTRY_SCREENS has ${ENTRY_SCREENS.length} items but FOCUS_POINTS has ${FOCUS_POINTS.length}`,
  )
}

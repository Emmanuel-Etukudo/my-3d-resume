// Whether this browser can create a WebGL context. Without it (search-engine renderers, old phones,
// locked-down corporate machines, 3D disabled) the site skips the 3D canvases and shows a static stage.
let cached: boolean | undefined

export function hasWebGL(): boolean {
  if (cached !== undefined) return cached
  try {
    const c = document.createElement('canvas')
    cached = !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    cached = false
  }
  return cached
}

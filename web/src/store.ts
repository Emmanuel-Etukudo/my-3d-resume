import { create } from 'zustand'

export type Theme = 'dark' | 'light'

// index.html sets <html data-theme> from localStorage before first paint; start from that.
const initialTheme: Theme =
  typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'

// Site-wide interaction state: expanded domain / hovered domain / whether the intro has been passed
interface StoreState {
  active: string | null // id of the expanded domain (null = overview)
  hovered: string | null // id of the hovered domain
  entered: boolean // whether the intro has been passed
  theme: Theme // colour theme: Night (dark, default) or light
  setTheme: (t: Theme) => void
  setActive: (id: string | null) => void
  setHovered: (id: string | null) => void
  enter: () => void
}

export const useStore = create<StoreState>((set) => ({
  active: null,
  hovered: null,
  entered: false,
  theme: initialTheme,
  setTheme: (theme) => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // private mode / storage disabled: the choice just won't persist
    }
    set({ theme })
  },
  setActive: (id) => set({ active: id }),
  setHovered: (id) => set({ hovered: id }),
  enter: () => set({ entered: true }),
}))

// Dev-only debug hook: e.g. __store.getState().setActive('ads') in the console
declare global {
  interface Window {
    __store?: typeof useStore
  }
}
if (import.meta.env.DEV) window.__store = useStore

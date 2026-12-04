import { Component, type ReactNode } from 'react'

// Error boundary for the WebGL canvases: if three.js fails at runtime (context creation, lost GPU, shader
// errors), render the fallback instead of letting the error unmount the whole page.
export default class GLBoundary extends Component<
  { fallback?: ReactNode; onError?: (error: unknown) => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.warn('3D disabled, showing the static fallback:', error)
    this.props.onError?.(error)
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children
  }
}

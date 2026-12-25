import { Component, type ReactNode } from 'react'

/** No WebGL (old devices, some privacy modes): show something else instead of crashing. */
export default class CardBoundary extends Component<{ onError?: () => void; fallback?: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onError?.()
  }
  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children
  }
}

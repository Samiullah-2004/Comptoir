import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useIntroDone } from '../../lib/intro'

const Assistant = lazy(() => import('./Assistant'))

/** He is an extra. If he cannot load, the shop goes on without him. */
class WithoutHim extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

interface Props {
  /** On pages where he would be in the way. */
  hidden: boolean
  /** The phone cart bar is up, and he stands on top of it. */
  raised: boolean
}

/** Comes in once the opening is over and the page has nothing better to do. */
export default function AssistantMount(props: Props) {
  const introDone = useIntroDone()
  const [idle, setIdle] = useState(false)

  useEffect(() => {
    if (!introDone || idle) return
    const go = () => setIdle(true)
    if ('requestIdleCallback' in window) {
      // Not at the first quiet moment: the hero is still arriving.
      let id = 0
      const t = setTimeout(() => { id = window.requestIdleCallback(go, { timeout: 3000 }) }, 1700)
      return () => {
        clearTimeout(t)
        window.cancelIdleCallback(id)
      }
    }
    const t = setTimeout(go, 2500)
    return () => clearTimeout(t)
  }, [introDone, idle])

  if (!idle) return null
  return (
    <WithoutHim>
      <Suspense fallback={null}><Assistant {...props} /></Suspense>
    </WithoutHim>
  )
}

import {
  useCallback, useEffect, useId, useLayoutEffect, useReducer, useRef, useState,
} from 'react'

const useCommit = typeof window === 'undefined' ? useEffect : useLayoutEffect

export type TrailIssue = {
  id: string
  label: string
  message: string
  path: readonly string[]
}

export type TrailOptions = {
  /** Milliseconds allowed for revealing and focusing a field. Zero disables the deadline. */
  timeoutMs?: number
  errors: readonly TrailIssue[]
  reveal: (path: readonly string[], signal: AbortSignal) => void | Promise<void>
}

export type TrailController = {
  activeId: string | null
  activeIndex: number
  next: () => void
  previous: () => void
  first: () => void
  last: () => void
  errors: readonly TrailIssue[]
  registerTarget: (id: string) => (node: HTMLElement | null) => void
  focusSummary: () => void
  goTo: (issue: TrailIssue) => void
  cancel: () => void
  waitingFor: string | null
  failure: string | null
  summaryRef: (node: HTMLElement | null) => void
}

function focusNode(node: HTMLElement | undefined) {
  if (!node?.isConnected || node.matches(':disabled') || node.closest('[inert], [hidden], [aria-hidden="true"]')) {
    return false
  }
  node.focus({ preventScroll: true })
  if (!node.matches(':focus')) return false
  const reduce = node.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  node.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: reduce ? 'instant' : 'smooth' })
  return true
}

export function useErrorTrail({ errors, reveal, timeoutMs = 8000 }: TrailOptions): TrailController {
  const targets = useRef(new Map<string, HTMLElement>())
  const bindings = useRef(new Map<string, (element: HTMLElement | null) => void>())
  const summary = useRef<HTMLElement | null>(null)
  const navigation = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Keep the order at the last jump so correcting a field does not skip its successor.
  const [anchor, setAnchor] = useState<{ id: string, order: string[] } | null>(null)
  const activeIndex = errors.findIndex(issue => issue.id === anchor?.id)
  const activeId = errors[activeIndex]?.id ?? null
  const [waitingFor, setWaiting] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [toSummary, setToSummary] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [, wake] = useReducer((tick: number) => tick + 1, 0)

  const summaryRef = useCallback((node: HTMLElement | null) => {
    summary.current = node
  }, [])

  // Stable callbacks also catch fields that mount in a child-only render.
  const registerTarget = useCallback((id: string) => {
    let bind = bindings.current.get(id)
    if (!bind) {
      bind = (node: HTMLElement | null) => {
        if (node) {
          targets.current.set(id, node)
          if (navigation.current) wake()
        } else targets.current.delete(id)
      }
      bindings.current.set(id, bind)
    }
    return bind
  }, [])

  const cancel = useCallback(() => {
    clearTimeout(timer.current)
    setAnchor(null)
    navigation.current?.abort()
    navigation.current = null
    setWaiting(null)
    setFailure(null)
    setToSummary(false)
    setReady(false)
  }, [])

  function focusSummary() {
    cancel()
    setToSummary(true)
  }

  async function goTo(issue: TrailIssue) {
    cancel()
    setAnchor({ id: issue.id, order: errors.map(item => item.id) })
    const task = new AbortController()
    navigation.current = task
    setWaiting(issue.id)
    if (timeoutMs > 0) {
      timer.current = setTimeout(() => {
        if (navigation.current !== task) return
        cancel()
        setFailure('Could not focus ' + issue.label + ' in time. Select the field to try again.')
      }, timeoutMs)
    }
    try {
      await reveal(issue.path, task.signal)
      if (!task.signal.aborted) setReady(true)
    } catch (reason) {
      if (task.signal.aborted) return
      cancel()
      const message = reason instanceof Error ? reason.message : 'Please try again.'
      setFailure('Could not open ' + issue.label + '. ' + message)
    }
  }

  function jump(index: number) {
    if (errors[index]) void goTo(errors[index])
  }

  function move(direction: 1 | -1) {
    if (!errors.length) return
    if (activeIndex >= 0) return jump((activeIndex + direction + errors.length) % errors.length)
    if (anchor) {
      const current = new Map(errors.map((issue, i) => [issue.id, i]))
      const { order, id } = anchor
      const start = order.indexOf(id)
      for (let step = 1; step < order.length; step++) {
        const index = current.get(order[(start + step * direction + order.length) % order.length])
        if (index !== undefined) return jump(index)
      }
    }
    jump(direction === 1 ? 0 : errors.length - 1)
  }

  useCommit(() => () => {
    clearTimeout(timer.current)
    navigation.current?.abort()
  }, [])
  useCommit(() => {
    if (toSummary) {
      const first = summary.current?.querySelector<HTMLElement>('[data-et-jump]')
      if (first) focusNode(first)
      else if (summary.current) focusNode(summary.current)
      setToSummary(false)
      return
    }
    if (!errors.length && (anchor || failure)) {
      cancel()
      return
    }
    if (waitingFor === null) return
    if (!errors.some(error => error.id === waitingFor)) {
      cancel()
      return
    }
    if (!ready) return

    const task = navigation.current
    const focus = () => {
      if (task && task === navigation.current && !task.signal.aborted && focusNode(targets.current.get(waitingFor))) {
        if (navigation.current !== task) return false
        clearTimeout(timer.current)
        navigation.current = null
        setReady(false)
        setWaiting(null)
        return true
      }
      return false
    }
    if (focus()) return

    // A mounted target can become available when a parent removes hidden/inert.
    const element = targets.current.get(waitingFor)
    if (!element || typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(focus)
    for (let node: HTMLElement | null = element; node; node = node.parentElement) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: ['class', 'style', 'hidden', 'open', 'disabled', 'inert', 'aria-hidden'],
      })
    }
    return () => observer.disconnect()
  })

  return {
    errors, registerTarget, goTo, cancel, waitingFor, failure, focusSummary, summaryRef,
    activeId, activeIndex, first: () => jump(0), last: () => jump(errors.length - 1),
    next: () => move(1), previous: () => move(-1),
  }
}

function Arrow({ direction }: { direction: 'up' | 'down' | 'out' }) {
  const paths = { up: 'M6 12l6-6 6 6M12 6v13', down: 'M6 12l6 6 6-6M12 18V5', out: 'M5 19 18 6M6 6h12v12' }
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[direction]} />
  </svg>
}

export function ErrorTrail({ trail, title = 'Check these fields', showPath = false }: {
  trail: TrailController
  title?: string
  showPath?: boolean
}) {
  const heading = useId()
  if (!trail.errors.length && !trail.failure) return null
  return (
    <section ref={trail.summaryRef} className="et-summary" aria-labelledby={heading} tabIndex={-1}>
      <div className="et-heading">
        <h2 id={heading} aria-live="polite">{title}</h2>
        {trail.errors.length > 1 && <div className="et-nav">
          <button type="button" aria-label="Previous error" title="Previous error" onClick={trail.previous}>
            <Arrow direction="up" />
          </button>
          <button type="button" aria-label="Next error" title="Next error" onClick={trail.next}>
            <Arrow direction="down" />
          </button>
        </div>}
      </div>
      <ol>
        {trail.errors.map((error, index) => (
          <li key={error.id}>
            <button type="button" data-et-jump aria-current={error.id === trail.activeId || undefined}
              onKeyDown={event => {
                if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
                const count = trail.errors.length
                let target
                switch (event.key) {
                  case 'ArrowDown': target = (index + 1) % count; break
                  case 'ArrowUp': target = (index + count - 1) % count; break
                  case 'Home': target = 0; break
                  case 'End': target = count - 1; break
                  default: return
                }
                event.preventDefault()
                const list = event.currentTarget.closest('ol')
                list?.querySelectorAll<HTMLButtonElement>('[data-et-jump]')[target]?.focus()
              }}
              onClick={() => trail.goTo(error)}>
              <span>
                {showPath && error.path.length > 0 && <span className="et-path">{error.path.join(' / ')}</span>}
                <span className="et-message">{error.message}</span>
              </span>
              <Arrow direction="out" />
            </button>
          </li>
        ))}
      </ol>
      {trail.failure && <p role="alert">{trail.failure}</p>}
      {trail.waitingFor !== null && <div className="et-pending" role="status">
        Opening {trail.errors.find(e => e.id === trail.waitingFor)?.label}…
        <button type="button" onClick={trail.cancel}>Cancel</button>
      </div>}
    </section>
  )
}

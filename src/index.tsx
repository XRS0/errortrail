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
  errors: readonly TrailIssue[]
  reveal: (path: readonly string[], signal: AbortSignal) => void | Promise<void>
}

export type TrailController = {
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

export function useErrorTrail({ errors, reveal }: TrailOptions): TrailController {
  const targets = useRef(new Map<string, HTMLElement>())
  const bindings = useRef(new Map<string, (element: HTMLElement | null) => void>())
  const summary = useRef<HTMLElement | null>(null)
  const navigation = useRef<AbortController | null>(null)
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
    const task = new AbortController()
    navigation.current = task
    setWaiting(issue.id)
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

  useCommit(() => () => navigation.current?.abort(), [])
  useCommit(() => {
    if (toSummary) {
      const first = summary.current?.querySelector<HTMLElement>('[data-et-jump]')
      if (first) focusNode(first)
      else if (summary.current) focusNode(summary.current)
      setToSummary(false)
      return
    }
    if (waitingFor === null) return
    if (!errors.some(error => error.id === waitingFor)) {
      cancel()
      return
    }
    if (!ready) return

    const focus = () => {
      if (navigation.current && focusNode(targets.current.get(waitingFor))) {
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

  return { errors, registerTarget, goTo, cancel, waitingFor, failure, focusSummary, summaryRef }
}

export function ErrorTrail({ trail, title = 'Check these fields' }: {
  trail: TrailController
  title?: string
}) {
  const heading = useId()
  if (!trail.errors.length && !trail.failure) return null
  return (
    <section ref={trail.summaryRef} className="et-summary" aria-labelledby={heading} tabIndex={-1}>
      <h2 id={heading}>{title}</h2>
      <ol>
        {trail.errors.map(error => (
          <li key={error.id}>
            <button type="button" data-et-jump aria-label={error.message}
              onClick={() => trail.goTo(error)}>
              {error.message}<span aria-hidden="true">↗</span>
            </button>
          </li>
        ))}
      </ol>
      {trail.failure && <p role="alert">{trail.failure}</p>}
      {trail.waitingFor && <div className="et-pending" role="status">
        Opening {trail.errors.find(e => e.id === trail.waitingFor)?.label}…
        <button type="button" onClick={trail.cancel}>Cancel</button>
      </div>}
    </section>
  )
}

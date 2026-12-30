# ErrorTrail recipes

## Reveal nested disclosure panels

A settings screen can use native `<details>` elements for both the section and its advanced options. Register the input even when the panels are closed. Open the outer panel first so the inner field can receive focus.

```tsx
import { useRef } from 'react'
import { ErrorTrail, useErrorTrail, type TrailIssue } from '@xrs0/errortrail'

export function Notifications({ errors }: { errors: readonly TrailIssue[] }) {
  const section = useRef<HTMLDetailsElement>(null)
  const advanced = useRef<HTMLDetailsElement>(null)
  const issue = errors.find(error => error.id === 'replyTo')
  const trail = useErrorTrail({
    errors,
    timeoutMs: 2000,
    reveal([outer, inner]) {
      if (outer !== 'Mail' || inner !== 'Advanced' ||
          !section.current || !advanced.current) {
        throw new Error('These mail settings are unavailable.')
      }
      section.current.open = true
      advanced.current.open = true
    },
  })

  return <>
    <ErrorTrail trail={trail} showPath />
    <details ref={section}>
      <summary>Mail</summary>
      <details ref={advanced}>
        <summary>Advanced</summary>
        <label>Reply address
          <input type="email" name="replyTo" ref={trail.registerTarget('replyTo')}
            aria-invalid={Boolean(issue)}
            aria-describedby={issue ? 'reply-error' : undefined} />
        </label>
        {issue && <p id="reply-error">{issue.message}</p>}
      </details>
    </details>
  </>
}
```

Pass issues for this section with `id: 'replyTo'` and `path: ['Mail', 'Advanced']`. Keep the native summary controls operable so users can return to the field without the error list. If the panels are React-controlled, update their open state in `reveal` instead of assigning DOM properties.

## Add editor-style navigation inside a form

For a long form, offer **F8** and **Shift + F8** while focus is inside the editor. A visible button pair gives touch and assistive technology users the same actions.

```tsx
import type { ReactNode } from 'react'
import type { TrailController } from '@xrs0/errortrail'

export function IssueNavigator({ trail, children }: {
  trail: TrailController
  children: ReactNode
}) {
  return <div onKeyDown={event => {
    if (event.key !== 'F8' || !trail.errors.length || event.defaultPrevented ||
        event.altKey || event.ctrlKey || event.metaKey ||
        event.nativeEvent.isComposing) return
    event.preventDefault()
    if (event.shiftKey) trail.previous()
    else trail.next()
  }}>
    <nav aria-label="Issue navigation">
      <button type="button" disabled={!trail.errors.length}
        aria-keyshortcuts="Shift+F8" onClick={trail.previous}>Previous issue</button>
      <button type="button" disabled={!trail.errors.length}
        aria-keyshortcuts="F8" onClick={trail.next}>Next issue</button>
    </nav>
    {children}
  </div>
}
```

Wrap the fields and summary in this component using the same controller. Keep issue IDs stable when validation removes an item. Call `trail.cancel()` when the user explicitly leaves the editor. Calling it after every edit discards the position needed to find the next unresolved field.

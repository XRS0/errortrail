![ErrorTrail reveals fields inside hidden sections of a form](assets/cover.webp)

# ErrorTrail

A React error summary that can open a different tab, expand a section and focus an input that did not exist when the user clicked. Your app controls the panels. ErrorTrail connects each issue to its field.

**[Try the form](https://xrs0.github.io/errortrail/)** · [Source](src/index.tsx) · [Complete example](demo/main.tsx)

![Submitting a draft and jumping from the error summary to the ZIP code field](assets/demo.gif)

## Follow the first error

1. Choose **Save** in the demo. The first of two errors receives focus.
2. Press **Enter**. Shipping opens, Delivery address expands, and the cursor lands in ZIP code.
3. Enter a ZIP code, then follow the remaining link to Billing. Return to Shipping to see the value you entered.

## Install

Use the release tarball in a React 18 or 19 app.

```sh
npm install https://github.com/XRS0/errortrail/releases/download/v0.1.0/xrs0-errortrail-0.1.0.tgz
```

## Wire up a section

```tsx
import { useState } from 'react'
import { ErrorTrail, useErrorTrail } from '@xrs0/errortrail'
import '@xrs0/errortrail/style.css'

const issue = {
  id: 'zip',
  label: 'ZIP code',
  message: 'ZIP code is required',
  path: ['shipping'],
}

export function Address() {
  const [submitted, setSubmitted] = useState(false)
  const [zip, setZip] = useState('')
  const [open, setOpen] = useState(false)
  const errors = submitted && !zip.trim() ? [issue] : []

  const trail = useErrorTrail({
    errors,
    reveal([section]) {
      if (section === 'shipping') setOpen(true)
    },
  })

  return (
    <form noValidate onSubmit={event => {
      event.preventDefault()
      setSubmitted(true)
      if (!zip.trim()) trail.focusSummary()
    }}>
      <ErrorTrail trail={trail} />
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        Shipping
      </button>
      {open && (
        <label>
          ZIP code
          <input required ref={trail.registerTarget('zip')}
            value={zip} onChange={event => setZip(event.target.value)}
            aria-invalid={Boolean(errors.length)}
            aria-describedby={errors.length ? 'zip-error' : undefined} />
          {errors.length > 0 && <span id="zip-error">{issue.message}</span>}
        </label>
      )}
      <button type="submit">Save</button>
    </form>
  )
}
```

## Navigation contract

| API | Behavior |
| --- | --- |
| `errors` | Ordered issues with unique string IDs, field labels, messages and an array of section names. |
| `reveal(path, signal)` | Open the ancestors of the requested field. Return a promise for asynchronous work. If the route is unavailable, throw an error with a user-facing message. |
| `trail.registerTarget(id)` | Attach this callback ref to the actual focusable element. Forward the ref through any custom input. |
| `trail.focusSummary()` | Focus the first error button after the host commits its errors. |
| `trail.goTo(issue)` | Initiate a jump from another control, such as a custom summary. |
| `trail.cancel()` | Abort the pending jump and clear its message. Call this on form reset or manual navigation. |

When another jump starts, the previous signal is aborted. Check the signal after any async work before changing your app's navigation. A missing field stays pending until mounted, cancelled or removed from the error list. The component shows a Cancel button while waiting. The target must be focusable and visible once its ancestors open.

The summary uses regular buttons, supports keyboard navigation and respects reduced motion. Import the optional stylesheet and set `--et-bg`, `--et-text` and `--et-rule` on a parent to customize it. Validation, persistence and data submission belong to the host app.

## Develop locally

Use Node.js 22.12+ and npm.

```sh
git clone https://github.com/XRS0/errortrail.git
cd errortrail
npm install
npm run dev
```

`npm run build` writes JavaScript, TypeScript declarations and CSS to `dist/`. `npm run build:demo` writes the example to `site/`. To use a local change, build the library, run `npm pack` and install the generated tarball in your consuming app.

[![ErrorTrail — A red trail links a series of gateways across a mountain ridge](assets/cover.webp)](https://xrs0.github.io/errortrail/)

<h3 align="center">Take users straight to the invalid field.</h3>

<p align="center"><strong><a href="https://xrs0.github.io/errortrail/">Live demo</a></strong> &nbsp; · &nbsp; <a href="https://github.com/XRS0/errortrail/releases/download/v0.2.0/errortrail.html">Offline HTML</a> &nbsp; · &nbsp; <a href="#install">Install</a> &nbsp; · &nbsp; <a href="docs/recipes.md">Recipes</a> &nbsp; · &nbsp; <a href="demo/main.tsx">Example app</a> &nbsp; · &nbsp; <a href="https://github.com/XRS0/errortrail/releases/tag/v0.2.0">v0.2.0</a></p>

A React validation summary can lead to a field inside a hidden tab or a collapsed section. ErrorTrail waits for the input to mount, then moves focus to it.

[![An error summary reveals a ZIP code field and a billing email before the form is saved.](assets/preview.gif)](https://xrs0.github.io/errortrail/)

## Follow the first error

1. Choose **Save** in the demo. The first of two errors receives focus.
2. Press **Enter**. Shipping opens, Delivery address expands, and the cursor lands in ZIP code.
3. Enter `97205`, choose **Go to field**, then enter `billing@example.com` and **Save**.
4. Reset the example. This time use **End** and **Enter** from the summary to start with Billing. While both fields are still empty, try **Next field** to cycle back to Shipping.

## Integration recipes

Reveal nested disclosure panels or cycle through errors with F8 and Shift + F8 inside an editor. [Open both recipes](docs/recipes.md) or inspect the [component source](src/index.tsx).

## Install

Use the release tarball in a React 18 or 19 app.

```sh
npm install https://github.com/XRS0/errortrail/releases/download/v0.2.0/xrs0-errortrail-0.2.0.tgz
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
| `trail.next()` · `trail.previous()` | Cycle through unresolved issues. Start at the first or last item when there is no previous selection. |
| `trail.first()` · `trail.last()` | Open an end of the list. All four navigation methods do nothing for an empty list. |
| `trail.activeId` · `trail.activeIndex` | ID and zero-based index of the selected issue. Return `null` and `-1` when absent or resolved. |
| `trail.waitingFor` · `trail.failure` | Pending issue ID and a message suitable for an alert. Each is `null` when inactive. |
| `trail.cancel()` | Abort the pending jump and clear the selection and message. Call this on form reset or manual navigation. |

## Jump across tabs without losing your place

Consider a checkout form with errors for a shipping address, a card number and a receipt email. When the card number is fixed and removed from the list, **Next** should jump to the receipt email. ErrorTrail remembers the IDs in their last order for exactly this case. Use stable IDs across revalidation. Array indexes can change when a row is deleted.

Use the same controller for a persistent footer and the summary. Every action can open a different tab.

```tsx
<ErrorTrail trail={trail} title={errors.length + ' problems'} showPath />
{errors.length > 0 && (
  <nav aria-label="Form errors">
    <button type="button" onClick={trail.previous}>Previous</button>
    <button type="button" onClick={trail.next}>Next</button>
  </nav>
)}
```

With a summary item focused, **↑** and **↓** cycle through items and **Home** and **End** select the first and last. **Enter** or **Space** opens the focused field. Arrow keys stay local to the list so your text inputs and tab controls retain their usual behavior. `showPath` displays the section names above each message. Leave it off when paths contain internal IDs.

## Wait for an async panel

```tsx
const trail = useErrorTrail({
  errors,
  timeoutMs: 5000,
  async reveal([step, group], signal) {
    await loadStep(step, { signal })
    if (signal.aborted) return
    setStep(step)
    setExpanded(group)
  },
})
```

The timeout covers both the reveal promise and the wait for a focusable target. It defaults to 8,000 ms. Set `timeoutMs: 0` for an indefinite wait. A timeout or failed reveal leaves a message in the summary. Select the same field to retry. Throw only errors that are safe to display.

When another jump starts, the previous signal is aborted. Check the signal after any async work before changing your app's navigation. A missing field stays pending until it appears, times out, is cancelled or leaves the error list. The component shows a Cancel button while waiting. The target must be focusable and visible once its ancestors open.

The hook observes ref attachment and changes to attributes such as `hidden`, `inert` and `disabled` on a mounted target and its ancestors. If a custom dialog only accepts focus after a CSS transition, return a promise from `reveal` that resolves at the end of the transition. A form needs a single registered element per ID. Link each input to its own inline message with `aria-describedby` as shown above.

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

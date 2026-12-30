import { useState, useRef } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDownRight, ArrowRight, Check, ChevronDown, Github, MapPin, RotateCcw, Waypoints } from 'lucide-react'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/source-serif-4/latin-400.css'
import '@fontsource/source-serif-4/latin-400-italic.css'
import { ErrorTrail, useErrorTrail, type TrailIssue } from '../src'
import '../src/style.css'
import './app.css'

const tabs = ['Profile', 'Shipping', 'Billing'] as const
const original = {
  first: 'June', last: 'Atwood', email: 'june@example.com', studio: 'Northline Press',
  street: '22 Evergreen Lane', city: 'Portland', zip: '', shippingName: 'June Atwood',
  invoice: '', billingName: 'Northline Press',
}
const fields = {
  first: 'First name', last: 'Last name', email: 'Contact email', studio: 'Studio',
  street: 'Street address', city: 'City', zip: 'ZIP code', shippingName: 'Recipient',
  invoice: 'Billing email', billingName: 'Company name',
}
type Field = keyof typeof original
type Tab = typeof tabs[number]

function validate(data: typeof original) {
  const issues: TrailIssue[] = []
  const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
  if (data.email && !email.test(data.email)) issues.push({
    id: 'email', label: fields.email, path: ['Profile'], message: 'Enter a valid contact email',
  })
  if (!/^\d{5}(-\d{4})?$/.test(data.zip.trim())) issues.push({
    id: 'zip', label: fields.zip, path: ['Shipping', 'Delivery address'], message: data.zip.trim() ? 'Use 5 digits or ZIP+4' : 'ZIP code is required',
  })
  if (!email.test(data.invoice)) issues.push({
    id: 'invoice', label: fields.invoice, path: ['Billing'], message: data.invoice.trim() ? 'Enter a valid billing email' : 'Billing email is required',
  })
  return issues
}

function App() {
  const [data, setData] = useState(original)
  const [tab, setTab] = useState<Tab>('Profile')
  const [expanded, setExpanded] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [saved, setSaved] = useState(false)
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([])
  const errors = submitted ? validate(data) : []
  const trail = useErrorTrail({
    errors,
    reveal([target, group]) {
      setTab(target as Tab)
      if (group === 'Delivery address') setExpanded(true)
    },
  })

  function save(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (validate(data).length) trail.focusSummary()
    else { trail.cancel(); setSaved(true) }
  }
  function reset() {
    trail.cancel()
    setTab('Profile')
    setExpanded(false)
    setData(original)
    setSubmitted(false)
    setSaved(false)
  }
  function switchTab(next: Tab) {
    trail.cancel()
    setTab(next)
  }
  function keyNav(e: KeyboardEvent, i: number) {
    let next: number
    if (e.key === 'ArrowRight') next = (i + 1) % tabs.length
    else if (e.key === 'ArrowLeft') next = (i + tabs.length - 1) % tabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    else return
    e.preventDefault()
    switchTab(tabs[next])
    tabsRef.current[next]?.focus()
  }

  function field(key: Field, placeholder?: string) {
    const error = errors.find(e => e.id === key)
    const required = key === 'zip' || key === 'invoice'
    return (
      <div className="field">
        <label htmlFor={key}>{fields[key]}{required && <span aria-hidden> *</span>}</label>
        <input id={key} type={key === 'invoice' || key === 'email' ? 'email' : 'text'}
          value={data[key]} placeholder={placeholder} required={required} ref={trail.registerTarget(key)}
          aria-invalid={Boolean(error)} aria-describedby={error ? key + '-message' : undefined}
          onChange={e => {
            setData({ ...data, [key]: e.target.value })
            setSaved(false)
          }}
        />
        {error && <small id={key + '-message'}>{error.message}</small>}
      </div>
    )
  }
  return (
    <>
      <header>
        <div className="logo"><Waypoints size={24} strokeWidth={2.2} /> ErrorTrail</div>
        <nav>
          <button type="button" onClick={reset}><RotateCcw size={15}/>Reset</button>
          <a href="https://github.com/XRS0/errortrail"><Github size={16}/>GitHub</a>
        </nav>
      </header>
      <main>
        <aside>
          <div className="label"><ArrowDownRight size={17} />Interactive example</div>
          <h1>Find the<br/><em>missing</em> fields.</h1>
          <p>{!submitted ? 'Save this draft. Two empty fields are hidden in other tabs, one inside a closed section.'
            : errors.length ? 'Use ↑ or ↓ to pick a field in the list. Press Enter to open its section and start typing.'
            : saved ? 'Both sections are complete. Reset the example to try the keyboard flow.'
            : 'Both fields are filled in. Save the draft to finish.'}</p>
          <ErrorTrail trail={trail} showPath title={errors.length === 1 ? 'One field left' : errors.length + ' fields need attention'} />
          {submitted && !errors.length && <div role="status" className="done">
            <Check size={18}/>{saved ? 'Draft saved in this demo' : 'Ready to save'}
          </div>}
        </aside>
        <form onSubmit={save} noValidate autoComplete="off">
          <div className="form-heading">
            <h2>Account details</h2>
            <span className="meter" aria-live="polite">
              {submitted && !errors.length && <Check size={16} />}
              {!submitted ? 'Draft' : errors.length ? errors.length + (errors.length === 1 ? ' issue' : ' issues') : saved ? 'Saved' : 'Complete'}
            </span>
          </div>
          <div className="tabs" role="tablist" aria-label="Account details">
            {tabs.map((name, i) => <button key={name} type="button"
              ref={node => { tabsRef.current[i] = node }}
              role="tab" id={'tab-' + name} aria-selected={tab === name}
              aria-controls={'panel-' + name} tabIndex={tab === name ? 0 : -1}
              onClick={() => switchTab(name)} onKeyDown={e => keyNav(e, i)}>
              {name}{errors.some(e => e.path[0] === name) && <span role="img" aria-label="has errors" className="dot"/>}
            </button>)}
          </div>
          {tabs.map(name => <div key={name} role="tabpanel" hidden={tab !== name}
            id={'panel-' + name} aria-labelledby={'tab-' + name}>
            {tab === name && (
              name === 'Profile' ? <>
                <div className="pair">{field('first')}{field('last')}</div>
                {field('email')}
                {field('studio')}
              </> : name === 'Shipping' ? <>
                {field('shippingName')}
                <div className="address">
                  <button type="button" aria-expanded={expanded} aria-controls="delivery"
                    onClick={() => setExpanded(!expanded)}>
                    <MapPin size={17} /> Delivery address <ChevronDown size={18} />
                  </button>
                  <div id="delivery" hidden={!expanded}>
                    {expanded && <>
                      {field('street')}
                      <div className="pair">{field('city')}{field('zip', '97205')}</div>
                    </>}
                  </div>
                </div>
              </> : <>
                {field('billingName')}
                {field('invoice', 'billing@example.com')}
              </>
            )}
          </div>)}
          <div className="actions">
            {errors.length ? (
              <button type="button" className="jump" onClick={trail.next}>
                {errors.length === 1 ? 'Go to field' : 'Next field'} <ArrowDownRight size={16} />
              </button>
            ) : <span>{saved ? 'Changes saved' : 'Local demo only'}</span>}
            <button className="save" type="submit">Save <ArrowRight size={17} /></button>
          </div>
        </form>
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App/>)

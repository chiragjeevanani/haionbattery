import { useEffect, useState } from 'react'
import { Send } from 'lucide-react'
import { adminApi } from '../../../lib/api.js'
import { useAuth } from '../components/authState.js'
import { Check, Field, Input, PageHead, Textarea } from '../components/ui.jsx'
import { useToast } from '../components/toastState.js'

const SAMPLE = {
  name: 'Rahul Sharma',
  site: 'NV Lithium OEM',
  phone: '+91 98765 43210',
  details: 'Type: Quote request\nName: Rahul Sharma\nPhone: 98765 43210\nProduct: 72V 40Ah e-rickshaw pack',
}
const fill = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (all, k) => (k in vars ? vars[k] : all))

export default function Emails() {
  const toast = useToast()
  const { email: adminEmail } = useAuth()
  const [m, setM] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [testTo, setTestTo] = useState('')
  const [testing, setTesting] = useState(false)

  useEffect(() => { adminApi.get('/mail').then(setM).catch(e => toast(e.message, 'error')) }, [toast])
  if (!m) return <p className="muted">Loading</p>

  const set = (k, v) => setM(cur => ({ ...cur, [k]: v }))
  const text = k => ({ value: m[k] ?? '', onChange: e => set(k, e.target.value) })

  const save = async e => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      setM(await adminApi.put('/mail', m))
      toast('Email settings saved.')
    } catch (err) {
      setErrors(err.fields || {})
      toast(err.message, 'error')
    } finally { setSaving(false) }
  }

  const test = async () => {
    const to = (testTo || adminEmail || '').trim()
    setTesting(true)
    try {
      await adminApi.post('/mail/test', { to })
      toast(`Test email sent to ${to}. Check the inbox (and the spam folder).`)
    } catch (err) {
      toast(err.message, 'error')
    } finally { setTesting(false) }
  }

  return (
    <form onSubmit={save} noValidate>
      <PageHead title="Emails">When someone sends an enquiry, the customer gets a confirmation email and your team gets an alert.</PageHead>

      <div className="a-card a-form">
        <h2>Sending</h2>
        <Check label="Send emails when an enquiry comes in" checked={m.enabled} onChange={v => set('enabled', v)} />
        <p className="lede muted">Enquiries are always saved in the admin panel, even when emails are off or fail to send.</p>
      </div>

      <div className="a-card a-form">
        <h2>Mail server (SMTP)</h2>
        <p className="lede muted">Your email provider gives you these details. For example Hostinger: smtp.hostinger.com, port 465. Google Workspace or Gmail: smtp.gmail.com, port 465, with an app password.</p>
        <div className="a-grid two">
          <Field label="SMTP server" error={errors.host}><Input placeholder="smtp.example.com" autoComplete="off" {...text('host')} /></Field>
          <Field label="Port" hint="465 (SSL) or 587 (TLS)."><Input inputMode="numeric" value={m.port} onChange={e => set('port', e.target.value.replace(/\D/g, ''))} /></Field>
          <Field label="Username" hint="Usually the full email address." error={errors.user}><Input autoComplete="off" {...text('user')} /></Field>
          <Field label="Password" hint={m.hasPass ? 'A password is saved. Leave empty to keep it.' : 'The password of that email account.'} error={errors.pass}>
            <Input type="password" autoComplete="new-password" placeholder={m.hasPass ? '••••••••' : ''} {...text('pass')} />
          </Field>
          <Field label="Sender name" hint="Shown as who the email is from."><Input placeholder="NV Lithium OEM" {...text('fromName')} /></Field>
          <Field label="Sender email" hint="Leave empty to use the username." error={errors.fromEmail}><Input type="email" placeholder="admin@nvlithumoem.in" {...text('fromEmail')} /></Field>
        </div>
      </div>

      <div className="a-card a-form">
        <h2>Alert to your team</h2>
        <Check label="Email us about every new enquiry" checked={m.adminEnabled} onChange={v => set('adminEnabled', v)} />
        <Field label="Send alerts to" hint="One or more addresses, separated by commas. Empty means the sender email." error={errors.notifyTo}><Input {...text('notifyTo')} /></Field>
        <p className="muted small">Pressing Reply on an alert writes straight to the customer.</p>
      </div>

      <div className="a-card a-form">
        <h2>Confirmation to the customer</h2>
        <Check label="Email the customer that their request was received" checked={m.customerEnabled} onChange={v => set('customerEnabled', v)} />
        <p className="muted small">Only sent when the customer wrote an email address in the form. These words are replaced: {'{name}'} customer's name, {'{site}'} business name, {'{phone}'} your phone number, {'{details}'} what they filled in.</p>
        <Field label="Subject"><Input {...text('customerSubject')} /></Field>
        <Field label="Message"><Textarea rows={10} {...text('customerMessage')} /></Field>
        <div className="a-preview" style={{ whiteSpace: 'pre-wrap' }}><strong>{fill(m.customerSubject, SAMPLE)}</strong>{'\n\n'}{fill(m.customerMessage, SAMPLE)}</div>
      </div>

      <div className="a-card a-form">
        <h2>Test</h2>
        <p className="lede muted">Save first, then send a test to check the details work.</p>
        <div className="a-grid two">
          <Field label="Send the test to"><Input type="email" placeholder={adminEmail} value={testTo} onChange={e => setTestTo(e.target.value)} /></Field>
        </div>
        <div><button type="button" className="a-btn a-btn--sm" onClick={test} disabled={testing}><Send /> {testing ? 'Sending' : 'Send a test email'}</button></div>
      </div>

      <div className="a-actions"><button className="a-btn a-btn--primary" type="submit" disabled={saving}>{saving ? 'Saving' : 'Save email settings'}</button></div>
    </form>
  )
}

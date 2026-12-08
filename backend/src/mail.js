import nodemailer from 'nodemailer';
import { col, getSettings } from './db.js';
import { str, bool } from './utils.js';

/*
  Enquiry emails over SMTP. The SMTP details live in the private "admin" collection (document _id "mail"),
  never in the public site settings, and the password is never sent back to the browser.
*/
export const MAIL_DEFAULTS = {
  enabled: false,
  host: '',
  port: 587,
  user: '',
  pass: '',
  fromName: '',
  fromEmail: '',
  notifyTo: '',
  adminEnabled: true,
  customerEnabled: true,
  customerSubject: 'We have received your request, {name}',
  customerMessage:
    'Hello {name},\n\nThank you for contacting {site}. Your request has reached us and our team will get back to you within one working day.\n\nWhat you sent us:\n{details}\n\nIf it is urgent, call us on {phone}.\n\nRegards,\nTeam {site}',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function getMail() {
  const d = await col('admin').findOne({ _id: 'mail' });
  return { ...MAIL_DEFAULTS, ...(d?.data || {}) };
}
const saveMail = data => col('admin').replaceOne({ _id: 'mail' }, { _id: 'mail', data }, { upsert: true });

/** What the admin page sees: everything except the password itself. */
export const publicMail = m => ({ ...m, pass: '', hasPass: Boolean(m.pass) });

/** Checks and stores what the admin page sent. An empty password keeps the saved one. */
export async function updateMail(body = {}) {
  const cur = await getMail();
  const port = Number(body.port);
  const next = {
    enabled: bool(body.enabled),
    host: str(body.host, 200),
    port: Number.isInteger(port) && port > 0 && port < 65536 ? port : 587,
    user: str(body.user, 200),
    pass: typeof body.pass === 'string' && body.pass ? body.pass.slice(0, 300) : cur.pass,
    fromName: str(body.fromName, 120),
    fromEmail: str(body.fromEmail, 200).toLowerCase(),
    notifyTo: str(body.notifyTo, 400),
    adminEnabled: bool(body.adminEnabled),
    customerEnabled: bool(body.customerEnabled),
    customerSubject: str(body.customerSubject, 200) || MAIL_DEFAULTS.customerSubject,
    customerMessage: str(body.customerMessage, 4000) || MAIL_DEFAULTS.customerMessage,
  };
  if (body.clearPass === true) next.pass = '';
  const fields = {};
  if (next.fromEmail && !EMAIL.test(next.fromEmail)) fields.fromEmail = 'Write an email address with an @.';
  if (next.notifyTo && !splitList(next.notifyTo).every(e => EMAIL.test(e))) fields.notifyTo = 'Write email addresses separated by commas.';
  if (next.enabled) {
    if (!next.host) fields.host = 'Write the SMTP server, like smtp.hostinger.com.';
    if (!next.user) fields.user = 'Write the SMTP username (usually the full email address).';
    if (!next.pass) fields.pass = 'Write the SMTP password.';
  }
  if (Object.keys(fields).length) {
    const err = new Error('Check the highlighted fields.');
    err.fields = fields;
    throw err;
  }
  await saveMail(next);
  return next;
}

const splitList = v => String(v || '').split(/[,;\s]+/).map(s => s.trim()).filter(Boolean);

function transport(m) {
  return nodemailer.createTransport({
    host: m.host,
    port: m.port,
    secure: m.port === 465,
    auth: { user: m.user, pass: m.pass },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  });
}

const from = (m, site) => ({ name: m.fromName || site, address: m.fromEmail || m.user });

const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const asHtml = text => `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1d2430">${escapeHtml(text).replace(/\n/g, '<br>')}</div>`;

const TYPE_LABEL = { quote: 'Quote request', custom: 'Custom pack request', contact: 'Message' };

function details(e) {
  return [
    ['Type', TYPE_LABEL[e.type] || 'Message'],
    ['Name', e.name],
    ['Phone', e.phone],
    ['Email', e.email],
    ['Product', e.product],
    ['Vehicle', e.vehicle],
    ['Voltage', e.voltage],
    ['Capacity', e.capacity],
    ['Message', e.message],
  ].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
}

const fill = (tpl, vars) => String(tpl).replace(/\{(\w+)\}/g, (all, k) => (k in vars ? vars[k] : all));

/** Sends the confirmation to the customer and the alert to the business. Never throws. */
export async function sendEnquiryEmails(enquiry) {
  try {
    const m = await getMail();
    if (!m.enabled || !m.host || !m.user || !m.pass) return;
    const settings = await getSettings();
    const site = settings.siteName || 'our team';
    const t = transport(m);
    const vars = { name: enquiry.name, site, phone: settings.phone || '', details: details(enquiry) };
    const jobs = [];

    if (m.customerEnabled && enquiry.email && EMAIL.test(enquiry.email)) {
      const text = fill(m.customerMessage, vars);
      jobs.push(t.sendMail({
        from: from(m, site),
        to: enquiry.email,
        replyTo: m.notifyTo ? splitList(m.notifyTo)[0] : undefined,
        subject: fill(m.customerSubject, vars),
        text,
        html: asHtml(text),
      }));
    }

    const team = splitList(m.notifyTo || m.fromEmail || m.user);
    if (m.adminEnabled && team.length) {
      const text = `A new enquiry came in from the website.\n\n${vars.details}\n\nOpen the admin panel to see all enquiries.`;
      jobs.push(t.sendMail({
        from: from(m, site),
        to: team,
        replyTo: enquiry.email && EMAIL.test(enquiry.email) ? { name: enquiry.name, address: enquiry.email } : undefined,
        subject: `New ${(TYPE_LABEL[enquiry.type] || 'message').toLowerCase()} from ${enquiry.name}`,
        text,
        html: asHtml(text),
      }));
    }

    const results = await Promise.allSettled(jobs);
    results.filter(r => r.status === 'rejected').forEach(r => console.error('Enquiry email failed:', r.reason?.message));
  } catch (e) {
    console.error('Enquiry email failed:', e.message);
  }
}

/** Sends one test email with the saved details. Throws a readable error when it fails. */
export async function sendTestEmail(to) {
  const m = await getMail();
  if (!m.host || !m.user || !m.pass) throw new Error('Save the SMTP server, username and password first.');
  if (!EMAIL.test(to || '')) throw new Error('Write the email address to send the test to.');
  const settings = await getSettings();
  const site = settings.siteName || 'Website';
  const text = `This is a test email from the ${site} website.\n\nIf you can read this, the email settings work.`;
  try {
    await transport(m).sendMail({ from: from(m, site), to, subject: `Test email from ${site}`, text, html: asHtml(text) });
  } catch (e) {
    throw new Error(`The email could not be sent: ${e.response || e.message}`);
  }
}

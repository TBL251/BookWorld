import { createTransport } from 'nodemailer'
import { compose } from './messages.mjs'

/** Reads the waiting emails and sends them. `settings` has the names used in deploy/mailer.env. */
export function createMailer(settings) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, MAILER_TOKEN, SITE_URL, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM } = settings
  for (const name of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'MAILER_TOKEN', 'SITE_URL', 'SMTP_HOST', 'SMTP_PORT', 'MAIL_FROM']) {
    if (!settings[name]) throw new Error(`Set ${name} in mailer.env`)
  }
  const transport = createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
    connectionTimeout: 15_000,
    socketTimeout: 30_000,
  })

  const call = async (name, body) => {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: MAILER_TOKEN, ...body }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) throw new Error(`${name} answered ${response.status}`)
    return response.status === 204 ? null : response.json()
  }

  /** Sends everything waiting. Returns how many were sent and how many failed. */
  async function runOnce() {
    let sent = 0
    let failed = 0
    for (;;) {
      const emails = await call('claim_emails', {})
      if (emails.length === 0) return { sent, failed }
      for (const email of emails) {
        try {
          // The same id if it has to be sent again, so mail programs can tell that it is one message.
          const messageId = `<order-${email.id}@bookworld>`
          await transport.sendMail({ from: MAIL_FROM, to: email.to, messageId, ...compose(email, SITE_URL) })
        } catch (error) {
          failed += 1
          await call('finish_email', { p_id: email.id, p_error: error.code ?? error.name })
          continue
        }
        sent += 1
        await call('finish_email', { p_id: email.id })
      }
    }
  }
  return { runOnce, close: () => transport.close() }
}

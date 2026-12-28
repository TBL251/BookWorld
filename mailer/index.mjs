import { createMailer } from './mailer.mjs'

const EVERY = 20_000
const mailer = createMailer(process.env)
// Never logs an address, a name or an order.
const log = (text) => console.log(`${new Date().toISOString()} ${text}`)

let stopping = false
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    stopping = true
  })
}

let lastProblem = ''
log('mailer started')
while (!stopping) {
  try {
    const { sent, failed } = await mailer.runOnce()
    if (sent || failed) log(`sent ${sent}, failed ${failed}`)
    if (lastProblem) log('working again')
    lastProblem = ''
  } catch (error) {
    if (error.message !== lastProblem) log(`waiting: ${error.message}`)
    lastProblem = error.message
  }
  for (let waited = 0; waited < EVERY && !stopping; waited += 500) await new Promise((resolve) => setTimeout(resolve, 500))
}
mailer.close()
log('mailer stopped')

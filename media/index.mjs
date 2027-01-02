import { createMedia } from './server.mjs'

const server = createMedia({ MEDIA_DIR: '/data', ...process.env }).listen(8080, () => console.log(`${new Date().toISOString()} media started`))
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close()
    server.closeIdleConnections()
  })
}

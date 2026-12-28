import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { bootstrap, openDatabase } from '@contactsx/db'
import { buildApp } from './app.ts'
import { loadConfig } from './config.ts'

const config = loadConfig()
mkdirSync(config.dataDir, { recursive: true })
const db = openDatabase(join(config.dataDir, 'contactsx.db'))
bootstrap(db)

const app = buildApp({ config, db })
await app.listen({ port: config.port, host: config.host })
app.log.info(
  { port: config.port, host: config.host, dataDir: config.dataDir, version: config.version },
  'ContactsX API listening',
)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    app
      .close()
      .then(() => process.exit(0))
      .catch(() => process.exit(1))
  })
}

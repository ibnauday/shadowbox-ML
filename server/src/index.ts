import { buildApp } from './app.ts'
import { ensureOwner } from './auth.ts'
import { runCleanup } from './cleanup.ts'
import { config } from './config.ts'
import { createPool, migrate } from './db.ts'
import { DiskStore } from './storage.ts'

const db = createPool(config.databaseUrl)
const store = new DiskStore(config.uploadDir)

// The database may still be starting when Docker starts us.
for (let i = 1; ; i++) {
  try {
    await db.query('select 1')
    break
  } catch (e) {
    if (i >= 30) throw e
    console.log(`Waiting for the database (${i})…`)
    await new Promise((r) => setTimeout(r, 2000))
  }
}
await migrate(db)
if (await ensureOwner(db, config.ownerUsername, config.ownerPassword))
  console.log(`Created the first owner login: ${config.ownerUsername}. Change the password in Admin > Team.`)

const app = await buildApp({ db, store, config }, { logger: true })
await app.listen({ port: config.port, host: '0.0.0.0' })

const clean = async () => {
  try {
    const r = await runCleanup(db, store, { photoDays: config.photoDaysAfterDelivery, draftDays: config.draftDays })
    if (r.files || r.drafts || r.unpaidOrders || r.deliveredOrders) app.log.info({ cleanup: r }, 'privacy cleanup')
  } catch (e) {
    app.log.error(e, 'cleanup failed')
  }
}
void clean()
setInterval(clean, config.cleanupEveryMinutes * 60_000).unref()

for (const sig of ['SIGINT', 'SIGTERM'] as const)
  process.on(sig, async () => {
    await app.close()
    await db.end()
    process.exit(0)
  })

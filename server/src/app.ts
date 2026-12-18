import rateLimit from '@fastify/rate-limit'
import Fastify from 'fastify'
import { ZodError } from 'zod'
import type { Config } from './config.ts'
import type { Db } from './db.ts'
import adminRoutes from './routes/admin.ts'
import publicRoutes from './routes/public.ts'
import type { FileStore } from './storage.ts'

export interface Deps {
  db: Db
  store: FileStore
  config: Config
}

export async function buildApp(deps: Deps, opts: { logger?: boolean } = {}) {
  const app = Fastify({
    logger: opts.logger ?? false,
    bodyLimit: 2 * 1024 * 1024,
    trustProxy: true,
  })

  // Pictures arrive as raw bytes, already shrunk on the phone.
  app.addContentTypeParser(['image/jpeg', 'image/png', 'image/webp'], { parseAs: 'buffer', bodyLimit: deps.config.maxUploadBytes }, (_req, body, done) => done(null, body))

  if (deps.config.rateLimit) await app.register(rateLimit, { global: false })

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) return reply.code(400).send({ error: 'Some details are missing or wrong.', issues: err.issues.map((i) => i.path.join('.')) })
    const e = err as { statusCode?: number; message: string }
    const code = e.statusCode ?? 500
    if (code >= 500) req.log.error(err)
    return reply.code(code).send({ error: code >= 500 ? 'Something went wrong on our side. Please try again.' : e.message })
  })

  app.get('/api/health', async () => {
    await deps.db.query('select 1')
    return { ok: true }
  })

  await app.register(publicRoutes, deps)
  await app.register(adminRoutes, deps)
  return app
}

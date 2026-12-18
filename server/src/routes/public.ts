// Routes the customer website uses. No login: customers are known by their phone number,
// and each phone (browser) gets a random device id for its unfinished designs.
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { normalisePhone } from '../../../shared/util.ts'
import type { Deps } from '../app.ts'
import { loadCatalog } from '../catalog.ts'
import { saveFile } from '../files.ts'
import { HttpError, createOrder, getOrder, photoIdsOf, publicOrder, resubmitPayment, setFeedback } from '../orders.ts'

const deviceOf = (req: FastifyRequest) => {
  const d = String(req.headers['x-device-id'] ?? '')
  if (!/^[a-z0-9-]{8,64}$/i.test(d)) throw new HttpError(400, 'Missing device id.')
  return d
}

const photoRef = z.object({ id: z.string().max(80), zoom: z.number(), x: z.number(), y: z.number() }).nullable()
export const designState = z.object({
  size: z.enum(['round', '8x8', 'a4', 'a3']),
  bg: z.string().max(80),
  accent: z.string().max(20),
  title: z.string().max(80),
  subtitle: z.string().max(120),
  day: z.string().max(10),
  month: z.string().max(20),
  books: z.tuple([z.string().max(40), z.string().max(40), z.string().max(40)]),
  note: z.string().max(300),
  elements: z.object({ top: z.string(), shelf: z.string(), plant: z.string(), accent: z.string() }),
  photos: z.record(z.string(), photoRef),
})

const orderBody = z.object({
  designId: z.string().max(80),
  state: designState,
  addonIds: z.array(z.string().max(40)).max(10),
  customer: z.object({
    name: z.string().trim().min(1).max(80),
    phone: z.string().max(20),
    whatsapp: z.boolean(),
    district: z.string().max(40),
    address: z.string().trim().min(8).max(300),
    recipient: z.string().max(80).optional(),
    occasionDate: z.string().max(10).optional(),
    giftNote: z.string().max(120).optional(),
  }),
  payment: z.object({
    method: z.enum(['bkash', 'nagad']),
    plan: z.enum(['full', 'advance']),
    trxid: z.string().max(20),
    sender: z.string().max(20),
  }),
})

export default async function publicRoutes(app: FastifyInstance, { db, store, config }: Deps) {
  // Everything the shop needs to start: settings, designs, elements, backgrounds and how busy the workshop is.
  app.get('/api/catalog', async () => {
    const cat = await loadCatalog(db)
    const q = await db.query("select count(*)::int as n from orders where status in ('paid', 'printing', 'crafting')")
    return { ...cat, workshopQueue: q.rows[0].n, paymentProvider: config.paymentProvider }
  })

  // ---- pictures ----
  app.post('/api/files', { config: { rateLimit: { max: 120, timeWindow: '10 minutes' } } }, async (req) => {
    const body = req.body
    if (!Buffer.isBuffer(body)) throw new HttpError(415, 'Please upload a picture.')
    return saveFile(db, store, 'photo', body, deviceOf(req))
  })

  app.get<{ Params: { id: string } }>('/api/files/:id', async (req, reply) => {
    const r = await db.query('select mime, kind from files where id = $1', [req.params.id])
    const f = r.rows[0]
    if (!f) return reply.code(404).send({ error: 'This picture was deleted or never existed.' })
    reply.header('content-type', f.mime)
    reply.header('cache-control', f.kind === 'asset' ? 'public, max-age=31536000, immutable' : 'private, max-age=86400')
    return reply.send(store.open(req.params.id))
  })

  // ---- unfinished designs ----
  app.get('/api/drafts', async (req) => {
    const r = await db.query('select design_id, data, updated_at from drafts where device_id = $1', [deviceOf(req)])
    return Object.fromEntries(r.rows.map((d) => [d.design_id, { ...d.data, designId: d.design_id, updatedAt: d.updated_at }]))
  })

  app.put<{ Params: { designId: string } }>('/api/drafts/:designId', async (req) => {
    const b = z.object({ state: designState, addons: z.array(z.string().max(40)).max(10) }).parse(req.body)
    await db.query(
      `insert into drafts (device_id, design_id, data, photo_ids) values ($1, $2, $3, $4)
       on conflict (device_id, design_id) do update set data = excluded.data, photo_ids = excluded.photo_ids, updated_at = now()`,
      [deviceOf(req), req.params.designId.slice(0, 80), JSON.stringify(b), photoIdsOf(b.state)],
    )
    return { ok: true }
  })

  app.delete<{ Params: { designId: string } }>('/api/drafts/:designId', async (req) => {
    await db.query('delete from drafts where device_id = $1 and design_id = $2', [deviceOf(req), req.params.designId])
    return { ok: true }
  })

  // ---- orders ----
  app.post('/api/orders', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } }, async (req, reply) => {
    const b = orderBody.parse(req.body)
    const o = await createOrder(db, { ...b, deviceId: String(req.headers['x-device-id'] ?? '') || undefined }, config.paymentProvider)
    return reply.code(201).send(publicOrder(o))
  })

  // Customers open an order with its number and their phone number, so others can't look it up.
  const mine = async (id: string, phone: unknown) => {
    const o = await getOrder(db, id.toUpperCase())
    if (!o || o.customer.phone !== normalisePhone(String(phone ?? ''))) throw new HttpError(404, 'We could not find an order with that number and phone.')
    return o
  }

  app.get<{ Params: { id: string }; Querystring: { phone?: string } }>('/api/orders/:id', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req) =>
    publicOrder(await mine(req.params.id, req.query.phone)))

  app.post<{ Params: { id: string } }>('/api/orders/:id/payment', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } }, async (req) => {
    const b = z.object({ phone: z.string(), trxid: z.string().max(20), sender: z.string().max(20) }).parse(req.body)
    return publicOrder(await resubmitPayment(db, await mine(req.params.id, b.phone), b.trxid, b.sender))
  })

  app.post<{ Params: { id: string } }>('/api/orders/:id/feedback', async (req) => {
    const b = z.object({ phone: z.string(), kind: z.enum(['love', 'change']), note: z.string().max(500).optional() }).parse(req.body)
    return publicOrder(await setFeedback(db, await mine(req.params.id, b.phone), b.kind, b.note))
  })
}

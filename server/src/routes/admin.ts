// Routes for the team's admin pages. Every route needs a staff login; some need a role.
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { Order, StaffRole } from '../../../shared/types.ts'
import type { Deps } from '../app.ts'
import { bearer, checkPassword, createSession, endSession, hashPassword, requireStaff } from '../auth.ts'
import { deleteItem, loadCatalog, saveItem } from '../catalog.ts'
import { runCleanup } from '../cleanup.ts'
import { type Channel, messageChannel } from '../connectors/messaging.ts'
import { saveFile } from '../files.ts'
import { HttpError, addCraftPhotos, changeStatus, getOrder, reviewPayment } from '../orders.ts'

const ROLES = ['owner', 'designer', 'crafter', 'delivery'] as const

export default async function adminRoutes(app: FastifyInstance, { db, store, config }: Deps) {
  const staff = (roles: StaffRole[] = []) => ({ preHandler: requireStaff(db, roles) })
  const order = async (id: string) => {
    const o = await getOrder(db, id)
    if (!o) throw new HttpError(404, 'Order not found.')
    return o
  }

  // ---- login ----
  app.post('/api/auth/login', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } }, async (req) => {
    const b = z.object({ username: z.string().max(60), password: z.string().max(200) }).parse(req.body)
    const r = await db.query('select id, username, name, role, active, pass_hash from staff where lower(username) = lower($1)', [b.username.trim()])
    const s = r.rows[0]
    if (!s || !s.active || !(await checkPassword(b.password, s.pass_hash))) throw new HttpError(401, 'Wrong username or password.')
    const token = await createSession(db, s.id)
    return { token, staff: { id: s.id, username: s.username, name: s.name, role: s.role, active: s.active } }
  })

  app.post('/api/auth/logout', async (req) => {
    const t = bearer(req)
    if (t) await endSession(db, t)
    return { ok: true }
  })

  app.get('/api/auth/me', staff(), async (req) => ({
    staff: req.staff,
    connectors: { payment: config.paymentProvider, whatsapp: config.whatsappProvider, sms: config.smsProvider },
    siteUrl: config.siteUrl,
  }))

  // ---- staff accounts (owner only) ----
  app.get('/api/admin/staff', staff(['owner']), async () =>
    (await db.query('select id, username, name, role, active from staff order by id')).rows)

  app.post('/api/admin/staff', staff(['owner']), async (req) => {
    const b = z.object({ username: z.string().trim().min(3).max(40).regex(/^[a-z0-9._-]+$/i), name: z.string().trim().min(1).max(60), role: z.enum(ROLES), password: z.string().min(8).max(200) }).parse(req.body)
    try {
      const r = await db.query('insert into staff (username, name, role, pass_hash) values ($1, $2, $3, $4) returning id, username, name, role, active', [b.username, b.name, b.role, await hashPassword(b.password)])
      return r.rows[0]
    } catch (e) {
      if ((e as { code?: string }).code === '23505') throw new HttpError(409, 'That username is taken.')
      throw e
    }
  })

  app.patch<{ Params: { id: string } }>('/api/admin/staff/:id', staff(['owner']), async (req) => {
    const b = z.object({ role: z.enum(ROLES).optional(), active: z.boolean().optional(), password: z.string().min(8).max(200).optional(), name: z.string().trim().min(1).max(60).optional() }).parse(req.body)
    const id = Number(req.params.id)
    if (id === req.staff!.id && (b.active === false || (b.role && b.role !== 'owner'))) throw new HttpError(400, 'You cannot lock yourself out.')
    const cur = (await db.query('select * from staff where id = $1', [id])).rows[0]
    if (!cur) throw new HttpError(404, 'Staff not found.')
    const r = await db.query('update staff set role = $2, active = $3, name = $4, pass_hash = $5 where id = $1 returning id, username, name, role, active', [
      id, b.role ?? cur.role, b.active ?? cur.active, b.name ?? cur.name, b.password ? await hashPassword(b.password) : cur.pass_hash,
    ])
    if (b.active === false || b.password) await db.query('delete from sessions where staff_id = $1', [id])
    return r.rows[0]
  })

  // ---- catalog ----
  app.get('/api/admin/catalog', staff(), async () => loadCatalog(db))

  app.put('/api/admin/settings', staff(['owner']), async (req) => {
    const b = z.record(z.string(), z.unknown()).parse(req.body)
    await db.query(
      `insert into settings (key, value) values ('settings', $1) on conflict (key) do update set value = excluded.value, updated_at = now()`,
      [JSON.stringify(b)],
    )
    return { ok: true }
  })

  const kinds = { designs: 'design', elements: 'element', backgrounds: 'background' } as const
  for (const [path, kind] of Object.entries(kinds)) {
    app.put<{ Params: { id: string } }>(`/api/admin/${path}/:id`, staff(['designer']), async (req) => {
      const b = z.object({ id: z.string().max(80) }).passthrough().parse(req.body)
      if (b.id !== req.params.id) throw new HttpError(400, 'Id mismatch.')
      await saveItem(db, kind, b.id, b)
      return { ok: true }
    })
    app.delete<{ Params: { id: string } }>(`/api/admin/${path}/:id`, staff(['designer']), async (req) => {
      await deleteItem(db, kind, req.params.id)
      return { ok: true }
    })
  }

  // Artwork for elements, backgrounds and design photos. Kept until you delete it.
  app.post('/api/admin/files', staff(['designer', 'crafter']), async (req) => {
    const q = z.object({ kind: z.enum(['asset', 'craft']) }).parse(req.query)
    if (!Buffer.isBuffer(req.body)) throw new HttpError(415, 'Please upload a picture.')
    return saveFile(db, store, q.kind, req.body)
  })

  // ---- orders ----
  app.get<{ Querystring: { status?: string } }>('/api/admin/orders', staff(), async (req) => {
    const r = await db.query(
      `select data from orders where ($1::text is null or status = $1)
       and (status not in ('delivered', 'cancelled') or updated_at > now() - interval '60 days')
       order by created_at desc limit 1000`,
      [req.query.status ?? null],
    )
    return r.rows.map((x) => x.data as Order)
  })

  app.get<{ Params: { id: string } }>('/api/admin/orders/:id', staff(), async (req) => order(req.params.id))

  app.post<{ Params: { id: string } }>('/api/admin/orders/:id/payment', staff(['owner']), async (req) => {
    const b = z.object({ approve: z.boolean(), note: z.string().max(200).optional(), received: z.number().int().min(0).optional() }).parse(req.body)
    return reviewPayment(db, await order(req.params.id), b.approve, req.staff!, b.note, b.received)
  })

  app.post<{ Params: { id: string } }>('/api/admin/orders/:id/status', staff(), async (req) => {
    const b = z.object({ status: z.enum(['printing', 'crafting', 'photo-sent', 'shipped', 'delivered', 'cancelled']), courier: z.string().max(40).optional(), tracking: z.string().max(60).optional(), note: z.string().max(200).optional() }).parse(req.body)
    return changeStatus(db, await order(req.params.id), b.status, req.staff!, { courier: b.courier, tracking: b.tracking?.trim() }, b.note)
  })

  app.post<{ Params: { id: string } }>('/api/admin/orders/:id/craft-photos', staff(['crafter']), async (req) => {
    const b = z.object({ ids: z.array(z.string().max(80)).min(1).max(10) }).parse(req.body)
    const ok = await db.query("select count(*)::int as n from files where id = any($1) and kind = 'craft'", [b.ids])
    if (ok.rows[0].n !== b.ids.length) throw new HttpError(400, 'Upload the photos first.')
    return addCraftPhotos(db, await order(req.params.id), b.ids)
  })

  // ---- messages ----
  app.get<{ Params: { id: string } }>('/api/admin/orders/:id/messages', staff(), async (req) =>
    (await db.query('select id, order_id as "orderId", channel, to_phone as "to", body, mode, staff, at from messages where order_id = $1 order by at desc', [req.params.id])).rows)

  // Manual mode: the admin already opened WhatsApp or SMS with the link; this records it.
  // API mode (later): the server sends it through the provider.
  app.post<{ Params: { id: string } }>('/api/admin/orders/:id/messages', staff(), async (req) => {
    const b = z.object({ channel: z.enum(['whatsapp', 'sms']), body: z.string().min(1).max(1000) }).parse(req.body)
    const o = await order(req.params.id)
    const provider = b.channel === 'whatsapp' ? config.whatsappProvider : config.smsProvider
    const res = await messageChannel(b.channel as Channel, provider).send({ to: o.customer.phone, body: b.body })
    const r = await db.query(
      'insert into messages (order_id, channel, to_phone, body, mode, staff) values ($1, $2, $3, $4, $5, $6) returning id, at',
      [o.id, b.channel, o.customer.phone, b.body, res.mode, req.staff!.name],
    )
    return { ...res, id: r.rows[0].id, at: r.rows[0].at }
  })

  // ---- privacy cleanup, also runs by itself every hour ----
  app.post('/api/admin/cleanup', staff(['owner']), async () =>
    runCleanup(db, store, { photoDays: config.photoDaysAfterDelivery, draftDays: config.draftDays }))
}

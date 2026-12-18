// End-to-end API tests against a real PostgreSQL database.
// Uses TEST_DATABASE_URL (default: a local "shadowbox_test" database), which is wiped first.
import assert from 'node:assert/strict'
import { mkdtemp, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import pg from 'pg'
import { SEED_DESIGNS } from '../../shared/catalog.ts'
import { buildApp } from '../src/app.ts'
import { ensureOwner } from '../src/auth.ts'
import { runCleanup } from '../src/cleanup.ts'
import { config as baseConfig } from '../src/config.ts'
import { migrate } from '../src/db.ts'
import { DiskStore } from '../src/storage.ts'

const url = process.env.TEST_DATABASE_URL ?? 'postgres://shadowbox:shadowbox@localhost:5432/shadowbox_test'
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)])
const DEVICE = 'device-test-1234'

let db: pg.Pool
let app: Awaited<ReturnType<typeof buildApp>>
let uploadDir: string
let store: DiskStore
let ownerToken = ''

before(async () => {
  const admin = new pg.Pool({ connectionString: url.replace(/\/[^/]+$/, '/postgres') })
  const name = url.split('/').pop()!
  await admin.query(`drop database if exists ${name}`)
  await admin.query(`create database ${name}`)
  await admin.end()
  db = new pg.Pool({ connectionString: url })
  await migrate(db)
  await ensureOwner(db, 'owner', 'owner-pass-123')
  uploadDir = await mkdtemp(path.join(tmpdir(), 'sb-up-'))
  store = new DiskStore(uploadDir)
  app = await buildApp({ db, store, config: { ...baseConfig, uploadDir, rateLimit: false } })
  const r = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'owner', password: 'owner-pass-123' } })
  ownerToken = r.json().token
})
after(async () => {
  await app.close()
  await db.end()
})

const auth = (t: string) => ({ authorization: `Bearer ${t}` })
const design = SEED_DESIGNS.find((d) => d.product === 'capsule')!

async function upload() {
  const r = await app.inject({ method: 'POST', url: '/api/files', headers: { 'content-type': 'image/jpeg', 'x-device-id': DEVICE }, payload: JPEG })
  assert.equal(r.statusCode, 200, r.body)
  return r.json().id as string
}

let trx = 0
async function placeOrder(extra: Record<string, unknown> = {}) {
  const photo = await upload()
  const r = await app.inject({
    method: 'POST',
    url: '/api/orders',
    headers: { 'x-device-id': DEVICE },
    payload: {
      designId: design.id,
      state: { ...design.defaults, photos: { main: { id: photo, zoom: 1, x: 0, y: 0 } } },
      addonIds: ['wrap'],
      customer: { name: 'Rina Akter', phone: '01712345678', whatsapp: true, district: 'Dhaka', address: 'House 1, Road 2, Dhanmondi' },
      payment: { method: 'bkash', plan: 'full', trxid: `9C7A1B${String(++trx).padStart(4, '0')}`, sender: '01812345678' },
      ...extra,
    },
  })
  return r
}

describe('health and catalog', () => {
  it('reports healthy', async () => {
    const r = await app.inject('/api/health')
    assert.equal(r.json().ok, true)
  })
  it('serves the built-in catalog with settings', async () => {
    const r = await app.inject('/api/catalog')
    const c = r.json()
    assert.ok(c.designs.length >= 20)
    assert.equal(c.settings.payNumbers.bkash.length, 11)
    assert.equal(c.paymentProvider, 'manual')
  })
})

describe('uploads', () => {
  it('rejects files that are not pictures', async () => {
    const r = await app.inject({ method: 'POST', url: '/api/files', headers: { 'content-type': 'image/jpeg', 'x-device-id': DEVICE }, payload: Buffer.from('not a picture at all') })
    assert.equal(r.statusCode, 415)
  })
  it('stores and serves a photo', async () => {
    const id = await upload()
    const r = await app.inject(`/api/files/${id}`)
    assert.equal(r.statusCode, 200)
    assert.equal(r.headers['content-type'], 'image/jpeg')
    assert.equal(r.rawPayload.length, JPEG.length)
  })
})

describe('orders with manual payment', () => {
  it('prices the order on the server, ignoring the phone', async () => {
    const r = await placeOrder()
    assert.equal(r.statusCode, 201, r.body)
    const o = r.json()
    assert.match(o.id, /^SB\d{4}$/)
    assert.equal(o.status, 'new')
    assert.equal(o.payment.status, 'submitted')
    assert.equal(o.delivery, 80)
    assert.equal(o.total, o.subtotal + 80)
    assert.equal(o.payment.amount, o.total)
    assert.equal(o.payment.paid, 0)
  })

  it('refuses a TrxID that another order already used', async () => {
    const first = (await placeOrder()).json()
    const r = await placeOrder({ payment: { method: 'bkash', plan: 'full', trxid: first.payment.trxid, sender: '01812345678' } })
    assert.equal(r.statusCode, 409)
  })

  it('refuses photos that were never uploaded', async () => {
    const r = await placeOrder({ state: { ...design.defaults, photos: { main: { id: 'photo_fake', zoom: 1, x: 0, y: 0 } } } })
    assert.equal(r.statusCode, 400)
  })

  it('only shows an order to someone with its phone number', async () => {
    const o = (await placeOrder()).json()
    assert.equal((await app.inject(`/api/orders/${o.id}?phone=01700000000`)).statusCode, 404)
    assert.equal((await app.inject(`/api/orders/${o.id}?phone=01712345678`)).statusCode, 200)
  })

  it('advance plan asks for the advance now and the rest on delivery', async () => {
    const o = (await placeOrder({ payment: { method: 'nagad', plan: 'advance', trxid: 'NG12345678', sender: '01812345678' } })).json()
    assert.equal(o.payment.amount, 300)
    const ok = await app.inject({ method: 'POST', url: `/api/admin/orders/${o.id}/payment`, headers: auth(ownerToken), payload: { approve: true } })
    assert.equal(ok.json().payment.due, o.total - 300)
  })

  it('reject, then the customer re-enters the TrxID, then approve', async () => {
    const o = (await placeOrder()).json()
    const rej = await app.inject({ method: 'POST', url: `/api/admin/orders/${o.id}/payment`, headers: auth(ownerToken), payload: { approve: false, note: 'Amount was short' } })
    assert.equal(rej.json().payment.status, 'rejected')
    const re = await app.inject({ method: 'POST', url: `/api/orders/${o.id}/payment`, payload: { phone: '01712345678', trxid: 'ab12cd34ef', sender: '01812345678' } })
    assert.equal(re.statusCode, 200, re.body)
    assert.equal(re.json().payment.trxid, 'AB12CD34EF')
    assert.equal(re.json().payment.status, 'submitted')
    const ok = await app.inject({ method: 'POST', url: `/api/admin/orders/${o.id}/payment`, headers: auth(ownerToken), payload: { approve: true } })
    assert.equal(ok.json().status, 'paid')
    assert.equal(ok.json().payment.paid, o.total)
  })
})

describe('staff roles and the workshop flow', () => {
  let crafter = ''
  let rider = ''
  before(async () => {
    for (const [username, role] of [['crafter1', 'crafter'], ['rider1', 'delivery']]) {
      const r = await app.inject({ method: 'POST', url: '/api/admin/staff', headers: auth(ownerToken), payload: { username, name: username, role, password: 'password-123' } })
      assert.equal(r.statusCode, 200, r.body)
    }
    crafter = (await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'crafter1', password: 'password-123' } })).json().token
    rider = (await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'rider1', password: 'password-123' } })).json().token
  })

  it('needs a login for admin pages', async () => {
    assert.equal((await app.inject('/api/admin/orders')).statusCode, 401)
  })

  it('only the owner approves payments', async () => {
    const o = (await placeOrder()).json()
    const r = await app.inject({ method: 'POST', url: `/api/admin/orders/${o.id}/payment`, headers: auth(crafter), payload: { approve: true } })
    assert.equal(r.statusCode, 403)
  })

  it('runs an order from paid to delivered, with messages logged', async () => {
    const o = (await placeOrder()).json()
    await app.inject({ method: 'POST', url: `/api/admin/orders/${o.id}/payment`, headers: auth(ownerToken), payload: { approve: true } })
    const step = (t: string, payload: object) => app.inject({ method: 'POST', url: `/api/admin/orders/${o.id}/status`, headers: auth(t), payload })
    assert.equal((await step(crafter, { status: 'printing' })).statusCode, 200)
    assert.equal((await step(crafter, { status: 'crafting' })).statusCode, 200)
    assert.equal((await step(crafter, { status: 'photo-sent' })).statusCode, 400, 'needs a photo first')
    const up = await app.inject({ method: 'POST', url: '/api/admin/files?kind=craft', headers: { ...auth(crafter), 'content-type': 'image/jpeg' }, payload: JPEG })
    const craftId = up.json().id
    await app.inject({ method: 'POST', url: `/api/admin/orders/${o.id}/craft-photos`, headers: auth(crafter), payload: { ids: [craftId] } })
    assert.equal((await step(crafter, { status: 'photo-sent' })).statusCode, 200)
    const fb = await app.inject({ method: 'POST', url: `/api/orders/${o.id}/feedback`, payload: { phone: '8801712345678', kind: 'love' } })
    assert.equal(fb.json().feedback.kind, 'love')
    assert.equal((await step(crafter, { status: 'shipped', courier: 'Steadfast', tracking: 'ST1' })).statusCode, 403, 'crafters do not ship')
    assert.equal((await step(rider, { status: 'shipped', courier: 'Steadfast' })).statusCode, 400, 'needs tracking')
    assert.equal((await step(rider, { status: 'shipped', courier: 'Steadfast', tracking: 'ST1' })).statusCode, 200)
    const done = await step(rider, { status: 'delivered' })
    assert.equal(done.json().status, 'delivered')
    const m = await app.inject({ method: 'POST', url: `/api/admin/orders/${o.id}/messages`, headers: auth(rider), payload: { channel: 'whatsapp', body: 'Delivered!' } })
    assert.equal(m.json().mode, 'manual')
    assert.match(m.json().link, /^https:\/\/wa\.me\/8801712345678\?text=Delivered/)
    const log = await app.inject({ url: `/api/admin/orders/${o.id}/messages`, headers: auth(ownerToken) })
    assert.equal(log.json().length, 1)
  })

  it('a deactivated account is logged out', async () => {
    const list = (await app.inject({ url: '/api/admin/staff', headers: auth(ownerToken) })).json()
    const id = list.find((s: { username: string }) => s.username === 'rider1').id
    await app.inject({ method: 'PATCH', url: `/api/admin/staff/${id}`, headers: auth(ownerToken), payload: { active: false } })
    assert.equal((await app.inject({ url: '/api/admin/orders', headers: auth(rider) })).statusCode, 401)
  })
})

describe('privacy cleanup', () => {
  const opts = { photoDays: 3, draftDays: 7 }
  const days = (n: number) => new Date(Date.now() + n * 864e5)

  it('deletes photos 3 days after delivery, not before', async () => {
    const o = (await placeOrder()).json()
    await db.query(`update orders set status = 'delivered', delivered_at = now() where id = $1`, [o.id])
    const photo = o.state.photos.main.id
    await runCleanup(db, store, opts, days(2))
    assert.equal((await app.inject(`/api/files/${photo}`)).statusCode, 200, 'kept for 2 days')
    await runCleanup(db, store, opts, days(3.1))
    assert.equal((await app.inject(`/api/files/${photo}`)).statusCode, 404, 'gone after 3 days')
    const files: string[] = await readdir(path.join(uploadDir, photo.slice(-2))).catch(() => [])
    assert.ok(!files.includes(photo), 'removed from disk')
    const after = (await app.inject(`/api/orders/${o.id}?phone=01712345678`)).json()
    assert.ok(after.photosDeletedAt)
    assert.equal(after.total, o.total, 'order record kept')
  })

  it('keeps drafts for 7 days, then deletes them and their photos', async () => {
    const photo = await upload()
    const state = { ...design.defaults, photos: { main: { id: photo, zoom: 1, x: 0, y: 0 } } }
    await app.inject({ method: 'PUT', url: `/api/drafts/${design.id}`, headers: { 'x-device-id': 'draft-device-1' }, payload: { state, addons: [] } })
    await runCleanup(db, store, opts, days(6))
    assert.equal(Object.keys((await app.inject({ url: '/api/drafts', headers: { 'x-device-id': 'draft-device-1' } })).json()).length, 1)
    await runCleanup(db, store, opts, days(7.1))
    assert.equal(Object.keys((await app.inject({ url: '/api/drafts', headers: { 'x-device-id': 'draft-device-1' } })).json()).length, 0)
    assert.equal((await app.inject(`/api/files/${photo}`)).statusCode, 404)
  })

  it('cancels orders whose payment was never confirmed after 7 days', async () => {
    const r = await placeOrder()
    assert.equal(r.statusCode, 201, r.body)
    const o = r.json()
    await runCleanup(db, store, opts, days(7.1))
    const after = (await app.inject(`/api/orders/${o.id}?phone=01712345678`)).json()
    assert.equal(after.status, 'cancelled')
  })
})

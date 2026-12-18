import { orderTotals, validTrxId } from '../../shared/price.ts'
import type { Customer, DesignState, Order, OrderEvent, OrderStatus, PayMethod, PayPlan, Staff } from '../../shared/types.ts'
import { normalisePhone, validPhone } from '../../shared/util.ts'
import { loadCatalog } from './catalog.ts'
import type { Db } from './db.ts'

export class HttpError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message)
  }
}

export const photoIdsOf = (s: DesignState) => Object.values(s.photos ?? {}).filter(Boolean).map((p) => p!.id)

export const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  new: ['paid', 'cancelled'],
  paid: ['printing', 'cancelled'],
  printing: ['crafting'],
  crafting: ['photo-sent'],
  'photo-sent': ['shipped', 'crafting'],
  shipped: ['delivered'],
}

/** Which staff roles may move an order into each status. The owner may do anything. */
export const ROLE_FOR_STATUS: Record<OrderStatus, Staff['role'][]> = {
  new: [],
  paid: [],
  cancelled: [],
  printing: ['designer', 'crafter'],
  crafting: ['crafter'],
  'photo-sent': ['crafter'],
  shipped: ['delivery'],
  delivered: ['delivery'],
}

export async function getOrder(db: Db, id: string): Promise<Order | null> {
  const r = await db.query('select data from orders where id = $1', [id])
  return r.rows[0]?.data ?? null
}

async function writeOrder(db: Db, o: Order) {
  await db.query(
    `update orders set data = $2, status = $3, phone = $4, photo_ids = $5, updated_at = now(),
     delivered_at = case when $3 = 'delivered' then coalesce(delivered_at, now()) else delivered_at end where id = $1`,
    [o.id, JSON.stringify(o), o.status, o.customer.phone, photoIdsOf(o.state)],
  )
}

export interface NewOrderInput {
  designId: string
  state: DesignState
  addonIds: string[]
  customer: Customer
  payment: { method: PayMethod; plan: PayPlan; trxid: string; sender: string }
  deviceId?: string
}

export async function createOrder(db: Db, input: NewOrderInput, provider = 'manual'): Promise<Order> {
  const cat = await loadCatalog(db)
  const design = cat.designs.find((d) => d.id === input.designId)
  if (!design) throw new HttpError(400, 'This design is no longer available.')
  const phone = normalisePhone(input.customer.phone)
  if (!validPhone(phone)) throw new HttpError(400, 'Please check your phone number.')
  const trxid = input.payment.trxid.trim().toUpperCase()
  if (!validTrxId(trxid)) throw new HttpError(400, 'Please check the TrxID. It is 8 to 10 letters and numbers from your payment message.')
  const sender = normalisePhone(input.payment.sender)
  if (!validPhone(sender)) throw new HttpError(400, 'Please write the number you paid from.')

  // Photos must be ones uploaded to us.
  const ids = photoIdsOf(input.state)
  if (ids.length) {
    const found = await db.query("select count(*)::int as n from files where id = any($1) and kind = 'photo'", [ids])
    if (found.rows[0].n !== new Set(ids).size) throw new HttpError(400, 'Some photos did not finish uploading. Please go back and add them again.')
  }

  // Prices always come from the server, never from the phone.
  const t = orderTotals(input.state, cat.settings, cat.elements, input.addonIds, input.customer.district, input.payment.plan)
  const no = (await db.query("select nextval('order_no') as n")).rows[0].n
  const now = new Date().toISOString()
  const order: Order = {
    id: 'SB' + no,
    createdAt: now,
    designId: design.id,
    designName: design.name,
    state: input.state,
    addons: t.addonRows.map((a) => a.name),
    addonIds: t.addonRows.map((a) => a.id),
    customer: { ...input.customer, phone },
    payment: {
      method: input.payment.method,
      plan: input.payment.plan,
      amount: t.payNow,
      trxid,
      sender,
      status: 'submitted',
      provider,
      paid: 0,
      due: t.total,
    },
    subtotal: t.subtotal,
    delivery: t.delivery,
    total: t.total,
    status: 'new',
    history: [{ status: 'new', at: now }],
    craftPhotos: [],
  }
  try {
    await db.query('insert into orders (id, phone, status, data, photo_ids, created_at) values ($1, $2, $3, $4, $5, $6)', [
      order.id, phone, 'new', JSON.stringify(order), ids, now,
    ])
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new HttpError(409, 'This TrxID is already used for another order. Please check it.')
    throw e
  }
  if (input.deviceId) await db.query('delete from drafts where device_id = $1 and design_id = $2', [input.deviceId, design.id])
  return order
}

/** The customer types a new TrxID after the team could not find the first one. */
export async function resubmitPayment(db: Db, o: Order, trxid: string, sender: string) {
  if (o.status !== 'new' || o.payment.status !== 'rejected') throw new HttpError(409, 'This payment is already being checked.')
  const t = trxid.trim().toUpperCase()
  if (!validTrxId(t)) throw new HttpError(400, 'Please check the TrxID.')
  const s = normalisePhone(sender)
  if (!validPhone(s)) throw new HttpError(400, 'Please write the number you paid from.')
  const next: Order = { ...o, payment: { ...o.payment, trxid: t, sender: s, status: 'submitted', note: undefined } }
  try {
    await writeOrder(db, next)
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new HttpError(409, 'This TrxID is already used for another order.')
    throw e
  }
  return next
}

/** The team checked the bKash or Nagad app and approves or rejects the payment. */
export async function reviewPayment(db: Db, o: Order, approve: boolean, staff: Staff, note?: string, received?: number) {
  if (o.status !== 'new') throw new HttpError(409, 'This payment was already approved.')
  const at = new Date().toISOString()
  let next: Order
  if (approve) {
    const paid = received ?? o.payment.amount
    next = {
      ...o,
      status: 'paid',
      payment: { ...o.payment, status: 'approved', reviewedBy: staff.name, reviewedAt: at, paid, due: Math.max(0, o.total - paid), note: undefined },
      history: [...o.history, { status: 'paid', at, by: staff.name, note: `Payment ${o.payment.trxid} approved` }],
    }
  } else {
    next = {
      ...o,
      payment: { ...o.payment, status: 'rejected', reviewedBy: staff.name, reviewedAt: at, note: note?.trim() || 'Payment not found' },
      history: [...o.history, { status: 'new', at, by: staff.name, note: `Payment ${o.payment.trxid} rejected: ${note?.trim() || 'not found'}` }],
    }
  }
  await writeOrder(db, next)
  return next
}

export async function changeStatus(db: Db, o: Order, status: OrderStatus, staff: Staff, patch: Partial<Pick<Order, 'courier' | 'tracking'>> = {}, note?: string) {
  if (status === 'paid') throw new HttpError(400, 'Approve the payment to confirm an order.')
  if (!(NEXT[o.status] ?? []).includes(status)) throw new HttpError(409, `An order can't go from ${o.status} to ${status}.`)
  if (staff.role !== 'owner' && !ROLE_FOR_STATUS[status].includes(staff.role)) throw new HttpError(403, 'Your role cannot do this step.')
  if (status === 'shipped' && !patch.tracking?.trim()) throw new HttpError(400, 'Add the courier tracking number.')
  if (status === 'photo-sent' && !o.craftPhotos.length) throw new HttpError(400, 'Upload a photo of the finished box first.')
  const ev: OrderEvent = { status, at: new Date().toISOString(), by: staff.name, ...(note ? { note } : {}) }
  const next: Order = { ...o, ...patch, status, history: [...o.history, ev], ...(status === 'crafting' ? { feedback: undefined } : {}) }
  await writeOrder(db, next)
  return next
}

export async function addCraftPhotos(db: Db, o: Order, ids: string[]) {
  const next: Order = { ...o, craftPhotos: [...o.craftPhotos, ...ids], feedback: undefined }
  await writeOrder(db, next)
  return next
}

export async function setFeedback(db: Db, o: Order, kind: 'love' | 'change', note?: string) {
  if (o.status !== 'photo-sent') throw new HttpError(409, 'Feedback opens when the photo of your box is ready.')
  const next: Order = { ...o, feedback: { kind, note: kind === 'change' ? note?.slice(0, 500) : undefined, at: new Date().toISOString() } }
  await writeOrder(db, next)
  return next
}

/** What a customer sees: the order without the team's internal notes. */
export function publicOrder(o: Order): Order {
  return { ...o, history: o.history.map(({ status, at }) => ({ status, at })), payment: { ...o.payment, reviewedBy: undefined } }
}

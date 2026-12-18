// Data layer for the website. The server (API + PostgreSQL) is the source of truth;
// this keeps a copy in memory for the screens and sends every change to the API.
import { useSyncExternalStore } from 'react'
import { BACKGROUNDS, DEFAULT_SETTINGS, SEED_DESIGNS } from '../../shared/catalog'
import { BUILTIN_ELEMENTS } from '../../shared/elements'
import type { Background, Design, DesignState, ElementDef, MessageLog, Order, OrderStatus, PayMethod, PayPlan, Settings, Staff } from '../../shared/types'
import { normalisePhone } from '../../shared/util'
import { api, ApiError, blobToDataUrl, dataUrlToBlob, fileUrl, staffToken } from './api'

export interface Draft {
  designId: string
  state: DesignState
  addons: string[]
  updatedAt: string
}

export interface Connectors {
  payment: string
  whatsapp: string
  sms: string
}

interface DB {
  ready: boolean
  offline: boolean
  settings: Settings
  designs: Design[]
  elements: ElementDef[]
  backgrounds: Background[]
  workshopQueue: number
  drafts: Record<string, Draft>
  orders: Order[]
  staff: Staff | null
  connectors: Connectors
  siteUrl: string
  toast: string
}

let db: DB = {
  ready: false,
  offline: false,
  settings: DEFAULT_SETTINGS,
  designs: SEED_DESIGNS,
  elements: BUILTIN_ELEMENTS,
  backgrounds: BACKGROUNDS,
  workshopQueue: 0,
  drafts: {},
  orders: [],
  staff: null,
  connectors: { payment: 'manual', whatsapp: 'manual', sms: 'manual' },
  siteUrl: '',
  toast: '',
}
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const patch = (p: Partial<DB>) => { db = { ...db, ...p }; emit() }

export function useDB(): DB {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => db)
}
export const snapshot = () => db

// ---------- messages to the person ----------
let toastTimer: ReturnType<typeof setTimeout> | undefined
export function toast(msg: string) {
  patch({ toast: msg })
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => patch({ toast: '' }), 5000)
}
const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.')
/** Runs a save in the background and shows a message if it fails. */
const bg = (p: Promise<unknown>) => { p.catch((e) => toast(errMsg(e))) }

// Waits a moment before saving, so typing in a box sends one request, not one per letter.
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const later = (key: string, fn: () => Promise<unknown>, ms = 400) => {
  clearTimeout(timers.get(key))
  timers.set(key, setTimeout(() => { timers.delete(key); bg(fn()) }, ms))
}

// ---------- start ----------
interface CatalogResponse {
  settings: Settings
  designs: Design[]
  elements: ElementDef[]
  backgrounds: Background[]
  workshopQueue?: number
}

export async function boot() {
  try {
    const [cat, drafts] = await Promise.all([
      api<CatalogResponse>('/catalog'),
      api<Record<string, Draft>>('/drafts').catch(() => ({})),
    ])
    patch({ ...cat, settings: { ...DEFAULT_SETTINGS, ...cat.settings }, workshopQueue: cat.workshopQueue ?? 0, drafts, ready: true, offline: false })
  } catch {
    // Server not reachable: show the built-in designs so the shop still opens.
    patch({ ready: true, offline: true })
  }
  if (staffToken.get()) await loadMe().catch(() => undefined)
}

export async function reloadCatalog() {
  const cat = await api<CatalogResponse>('/catalog')
  patch({ ...cat, settings: { ...DEFAULT_SETTINGS, ...cat.settings }, workshopQueue: cat.workshopQueue ?? 0 })
}

export const isLive = (d: Design, today = new Date()) =>
  d.status === 'published' && (!d.publishAt || new Date(d.publishAt + 'T00:00') <= today)

// ---------- staff login ----------
export async function login(username: string, password: string) {
  const r = await api<{ token: string; staff: Staff }>('/auth/login', { body: { username, password } })
  staffToken.set(r.token)
  await loadMe()
}
export async function loadMe() {
  try {
    const r = await api<{ staff: Staff; connectors: Connectors; siteUrl: string }>('/auth/me', { staff: true })
    patch({ staff: r.staff, connectors: r.connectors, siteUrl: r.siteUrl })
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) { staffToken.set(''); patch({ staff: null }) }
    throw e
  }
}
export async function logout() {
  await api('/auth/logout', { method: 'POST', staff: true }).catch(() => undefined)
  staffToken.set('')
  patch({ staff: null, orders: [] })
}
export const listStaff = () => api<Staff[]>('/admin/staff', { staff: true })
export const addStaff = (s: { username: string; name: string; role: Staff['role']; password: string }) => api<Staff>('/admin/staff', { body: s, staff: true })
export const updateStaff = (id: number, p: Partial<{ role: Staff['role']; active: boolean; password: string; name: string }>) =>
  api<Staff>(`/admin/staff/${id}`, { method: 'PATCH', body: p, staff: true })

// ---------- catalog (admin) ----------
const upsert = <T extends { id: string }>(list: T[], x: T) => (list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x])

export function saveSettings(s: Settings) {
  patch({ settings: s })
  later('settings', () => api('/admin/settings', { method: 'PUT', body: s, staff: true }), 600)
}
export function saveDesign(d: Design) {
  patch({ designs: upsert(db.designs, d) })
  later('design:' + d.id, () => api(`/admin/designs/${encodeURIComponent(d.id)}`, { method: 'PUT', body: d, staff: true }))
}
export function deleteDesign(id: string) {
  patch({ designs: db.designs.filter((x) => x.id !== id) })
  bg(api(`/admin/designs/${encodeURIComponent(id)}`, { method: 'DELETE', staff: true }))
}
export function saveElement(e: ElementDef) {
  patch({ elements: upsert(db.elements, e) })
  later('element:' + e.id, () => api(`/admin/elements/${encodeURIComponent(e.id)}`, { method: 'PUT', body: e, staff: true }))
}
export function saveBackground(b: Background) {
  patch({ backgrounds: upsert(db.backgrounds, b) })
  later('background:' + b.id, () => api(`/admin/backgrounds/${encodeURIComponent(b.id)}`, { method: 'PUT', body: b, staff: true }))
}

// ---------- unfinished designs ----------
export function saveDraft(dr: Draft) {
  const d = { ...dr, updatedAt: new Date().toISOString() }
  patch({ drafts: { ...db.drafts, [dr.designId]: d } })
  later('draft:' + dr.designId, () => api(`/drafts/${encodeURIComponent(dr.designId)}`, { method: 'PUT', body: { state: d.state, addons: d.addons } }), 500)
}
export function clearDraft(designId: string) {
  const rest = { ...db.drafts }
  delete rest[designId]
  patch({ drafts: rest })
  clearTimeout(timers.get('draft:' + designId))
  bg(api(`/drafts/${encodeURIComponent(designId)}`, { method: 'DELETE' }))
}

// ---------- orders (customer) ----------
const MINE = 'sb-my-orders'
type MyOrder = { id: string; phone: string }
export const myOrders = (): MyOrder[] => { try { return JSON.parse(localStorage.getItem(MINE) ?? '[]') } catch { return [] } }
const rememberOrder = (o: Order) => {
  const list = [{ id: o.id, phone: o.customer.phone }, ...myOrders().filter((x) => x.id !== o.id)].slice(0, 30)
  try { localStorage.setItem(MINE, JSON.stringify(list)) } catch { /* private mode */ }
}
const keepOrder = (o: Order) => { patch({ orders: upsert(db.orders, o) }); return o }

export interface NewOrder {
  designId: string
  state: DesignState
  addonIds: string[]
  customer: Order['customer']
  payment: { method: PayMethod; plan: PayPlan; trxid: string; sender: string }
}
export async function placeOrder(input: NewOrder) {
  const o = await api<Order>('/orders', { body: input })
  rememberOrder(o)
  clearTimeout(timers.get('draft:' + input.designId))
  const rest = { ...db.drafts }
  delete rest[input.designId]
  patch({ drafts: rest })
  return keepOrder(o)
}
export async function fetchOrder(id: string, phone: string) {
  const o = await api<Order>(`/orders/${encodeURIComponent(id.trim().toUpperCase())}?phone=${encodeURIComponent(normalisePhone(phone))}`)
  rememberOrder(o)
  return keepOrder(o)
}
export const resendPayment = async (o: Order, trxid: string, sender: string) =>
  keepOrder(await api<Order>(`/orders/${o.id}/payment`, { body: { phone: o.customer.phone, trxid, sender } }))
export const sendFeedback = async (o: Order, kind: 'love' | 'change', note?: string) =>
  keepOrder(await api<Order>(`/orders/${o.id}/feedback`, { body: { phone: o.customer.phone, kind, note } }))

// ---------- orders (admin) ----------
export async function loadAdminOrders() {
  patch({ orders: await api<Order[]>('/admin/orders', { staff: true }) })
}
export const loadAdminOrder = async (id: string) => keepOrder(await api<Order>(`/admin/orders/${id}`, { staff: true }))
export const reviewPayment = async (o: Order, approve: boolean, note?: string) =>
  keepOrder(await api<Order>(`/admin/orders/${o.id}/payment`, { body: { approve, note }, staff: true }))
export const setStatus = async (o: Order, status: OrderStatus, extra: { courier?: string; tracking?: string; note?: string } = {}) =>
  keepOrder(await api<Order>(`/admin/orders/${o.id}/status`, { body: { status, ...extra }, staff: true }))
export const addCraftPhotos = async (o: Order, ids: string[]) =>
  keepOrder(await api<Order>(`/admin/orders/${o.id}/craft-photos`, { body: { ids }, staff: true }))
export const loadMessages = (o: Order) => api<MessageLog[]>(`/admin/orders/${o.id}/messages`, { staff: true })
export const logMessage = (o: Order, channel: 'whatsapp' | 'sms', body: string) =>
  api<{ mode: string; link?: string }>(`/admin/orders/${o.id}/messages`, { body: { channel, body }, staff: true })
export const runCleanupNow = () => api<{ deliveredOrders: number; drafts: number; unpaidOrders: number; files: number }>('/admin/cleanup', { method: 'POST', staff: true })

// ---------- pictures ----------
// Kept as data URLs in memory, because the print and proof PDFs need the picture bytes.
const photoCache = new Map<string, string>() // '' = deleted or missing
const loading = new Set<string>()
const photoListeners = new Set<() => void>()
let photoVersion = 0
const photoEmit = () => { photoVersion++; photoListeners.forEach((l) => l()) }

/** Uploads a picture (already shrunk on the phone) and returns its id. */
export async function putImage(dataUrl: string, kind: 'photo' | 'craft' | 'asset' = 'photo') {
  const blob = dataUrlToBlob(dataUrl)
  const r = kind === 'photo'
    ? await api<{ id: string }>('/files', { raw: blob })
    : await api<{ id: string }>(`/admin/files?kind=${kind}`, { raw: blob, staff: true })
  photoCache.set(r.id, dataUrl)
  photoEmit()
  return r.id
}
export async function loadImages(ids: string[]) {
  const missing = ids.filter((id) => id && !photoCache.has(id) && !loading.has(id))
  if (!missing.length) return
  missing.forEach((id) => loading.add(id))
  await Promise.all(missing.map(async (id) => {
    try {
      const res = await fetch(fileUrl(id))
      photoCache.set(id, res.ok ? await blobToDataUrl(await res.blob()) : '')
    } catch {
      // Network problem: try again next time.
    } finally {
      loading.delete(id)
    }
  }))
  photoEmit()
}
export const imageSrc = (id?: string) => (id ? photoCache.get(id) || undefined : undefined)
export function useImages(ids: string[]): Record<string, string | undefined> {
  useSyncExternalStore((l) => { photoListeners.add(l); return () => photoListeners.delete(l) }, () => photoVersion)
  if (ids.some((id) => id && !photoCache.has(id))) void loadImages(ids)
  return Object.fromEntries(ids.filter(Boolean).map((id) => [id, photoCache.get(id) || undefined]))
}
/** True once we know a picture was deleted (for example after the 3-day privacy cleanup). */
export const imageGone = (id: string) => photoCache.get(id) === ''
export const photoIds = (s: DesignState) => Object.values(s.photos).filter(Boolean).map((p) => p!.id)
export { fileUrl }

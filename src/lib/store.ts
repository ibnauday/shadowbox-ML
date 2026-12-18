// Data layer for the prototype. Everything lives in this browser (IndexedDB),
// behind one small API, so it can be swapped for a real backend
// (for example Supabase: Postgres + storage + phone OTP) without touching the screens.
import { createStore, del, get, keys, set } from 'idb-keyval'
import { useSyncExternalStore } from 'react'
import { BACKGROUNDS, DEFAULT_SETTINGS, SEED_DESIGNS } from '../data/catalog'
import { BUILTIN_ELEMENTS } from '../data/elements'
import type { Background, Design, DesignState, ElementDef, Order, OrderStatus, Settings } from './types'
import { uid } from './util'

let idb: ReturnType<typeof createStore> | undefined
try {
  idb = createStore('shadowbox', 'kv')
} catch {
  idb = undefined
}
const mem = new Map<string, unknown>()
const kget = async <T,>(k: string): Promise<T | undefined> => {
  if (!idb) return mem.get(k) as T | undefined
  try { return await get<T>(k, idb) } catch { return mem.get(k) as T | undefined }
}
const kset = async (k: string, v: unknown) => {
  mem.set(k, v)
  if (!idb) return
  try { await set(k, v, idb) } catch { /* storage unavailable: keep in memory */ }
}

export interface Draft {
  designId: string
  state: DesignState
  addons: string[]
  updatedAt: string
}

interface DB {
  settings: Settings
  designs: Design[]
  elements: ElementDef[]
  backgrounds: Background[]
  orders: Order[]
  drafts: Record<string, Draft>
}

let db: DB = {
  settings: DEFAULT_SETTINGS,
  designs: SEED_DESIGNS,
  elements: BUILTIN_ELEMENTS,
  backgrounds: BACKGROUNDS,
  orders: [],
  drafts: {},
}
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export async function boot() {
  const [settings, designs, elements, backgrounds, orders, drafts] = await Promise.all([
    kget<Settings>('settings'),
    kget<Design[]>('designs'),
    kget<ElementDef[]>('elements'),
    kget<Background[]>('backgrounds'),
    kget<Order[]>('orders'),
    kget<Record<string, Draft>>('drafts'),
  ])
  // Merge saved admin edits over the built-in seed so new seed designs still appear.
  const mergeById = <T extends { id: string }>(seed: T[], saved?: T[]) => {
    if (!saved) return seed
    const byId = new Map(saved.map((x) => [x.id, x]))
    return [...seed.map((x) => byId.get(x.id) ?? x), ...saved.filter((x) => !seed.some((y) => y.id === x.id))]
  }
  db = {
    settings: { ...DEFAULT_SETTINGS, ...settings },
    designs: mergeById(SEED_DESIGNS, designs),
    elements: mergeById(BUILTIN_ELEMENTS, elements),
    backgrounds: mergeById(BACKGROUNDS, backgrounds),
    orders: orders ?? [],
    drafts: drafts ?? {},
  }
  emit()
}

function update<K extends keyof DB>(k: K, v: DB[K]) {
  db = { ...db, [k]: v }
  void kset(k, v)
  emit()
}

export function useDB(): DB {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l) },
    () => db,
  )
}
export const snapshot = () => db

// ---------- catalog (admin) ----------
export const saveSettings = (s: Settings) => update('settings', s)
export const saveDesign = (d: Design) =>
  update('designs', db.designs.some((x) => x.id === d.id) ? db.designs.map((x) => (x.id === d.id ? d : x)) : [...db.designs, d])
export const deleteDesign = (id: string) => update('designs', db.designs.filter((x) => x.id !== id))
export const saveElement = (e: ElementDef) =>
  update('elements', db.elements.some((x) => x.id === e.id) ? db.elements.map((x) => (x.id === e.id ? e : x)) : [...db.elements, e])
export const saveBackground = (b: Background) =>
  update('backgrounds', db.backgrounds.some((x) => x.id === b.id) ? db.backgrounds.map((x) => (x.id === b.id ? b : x)) : [...db.backgrounds, b])

export const isLive = (d: Design, today = new Date()) =>
  d.status === 'published' && (!d.publishAt || new Date(d.publishAt + 'T00:00') <= today)

// ---------- drafts ----------
export const saveDraft = (dr: Draft) => update('drafts', { ...db.drafts, [dr.designId]: { ...dr, updatedAt: new Date().toISOString() } })
export const clearDraft = (designId: string) => {
  const rest = { ...db.drafts }
  delete rest[designId]
  update('drafts', rest)
}

// ---------- orders ----------
export function createOrder(o: Omit<Order, 'id' | 'createdAt' | 'history' | 'craftPhotos'>): Order {
  const n = 1000 + db.orders.length + 1 + Math.floor(Math.random() * 9)
  const now = new Date().toISOString()
  const order: Order = { ...o, id: 'SB' + n, createdAt: now, history: [{ status: o.status, at: now }], craftPhotos: [] }
  update('orders', [order, ...db.orders])
  return order
}
export const saveOrder = (o: Order) => update('orders', db.orders.map((x) => (x.id === o.id ? o : x)))
export function setStatus(o: Order, status: OrderStatus, patch: Partial<Order> = {}) {
  const next = { ...o, ...patch, status, history: [...o.history, { status, at: new Date().toISOString() }] }
  saveOrder(next)
  return next
}

// ---------- images ----------
const photoCache = new Map<string, string>()
const photoListeners = new Set<() => void>()
let photoVersion = 0
export async function putImage(dataUrl: string, prefix = 'img') {
  const id = uid(prefix + '_')
  photoCache.set(id, dataUrl)
  photoVersion++
  photoListeners.forEach((l) => l())
  await kset('img:' + id, dataUrl)
  return id
}
export async function loadImages(ids: string[]) {
  const missing = ids.filter((id) => id && !photoCache.has(id))
  if (!missing.length) return
  await Promise.all(missing.map(async (id) => {
    const v = await kget<string>('img:' + id)
    if (v) photoCache.set(id, v)
  }))
  photoVersion++
  photoListeners.forEach((l) => l())
}
export const imageSrc = (id?: string) => (id ? photoCache.get(id) : undefined)
export function useImages(ids: string[]): Record<string, string | undefined> {
  useSyncExternalStore(
    (l) => { photoListeners.add(l); return () => photoListeners.delete(l) },
    () => photoVersion,
  )
  const key = ids.join(',')
  if (ids.some((id) => id && !photoCache.has(id))) void loadImages(ids)
  return Object.fromEntries(key.split(',').filter(Boolean).map((id) => [id, photoCache.get(id)]))
}
export const photoIds = (s: DesignState) => Object.values(s.photos).filter(Boolean).map((p) => p!.id)

// For the admin "reset demo" button.
export async function resetAll() {
  if (idb) {
    const ks = await keys(idb)
    await Promise.all(ks.map((k) => del(k, idb)))
  }
  mem.clear()
  location.reload()
}

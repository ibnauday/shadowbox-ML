export type SizeId = 'round' | '8x8' | 'a4' | 'a3'
export type ProductKind = 'capsule' | 'round'
export type SlotKey = 'top' | 'shelf' | 'plant' | 'accent'

export interface PhotoRef {
  id: string // key of the image in local photo storage
  zoom: number // 1 = cover
  x: number // pan, -1..1
  y: number
}

export interface DesignState {
  size: SizeId
  bg: string
  accent: string // plaque / title colour
  title: string
  subtitle: string
  day: string
  month: string
  books: [string, string, string]
  note: string
  elements: Record<SlotKey, string>
  photos: Record<string, PhotoRef | null>
}

export interface Design {
  id: string
  name: string
  tagline: string
  product: ProductKind
  categories: string[]
  photos: string[] // real crafted photos (paths or data URLs)
  status: 'published' | 'draft'
  publishAt?: string // yyyy-mm-dd, shows from this date
  made: number
  isNew?: boolean
  defaults: DesignState
}

export type Material = 'print' | 'pvc' | 'laser' | '3d'
export interface ElementDef {
  id: string
  name: string
  group: string
  material: Material
  price: number
  available: boolean
  src?: string // uploaded PNG data URL (admin)
}

export interface Background {
  id: string
  name: string
  kind: 'color' | 'pattern' | 'image'
  color: string
  src?: string
}

export type OrderStatus = 'new' | 'paid' | 'printing' | 'crafting' | 'photo-sent' | 'shipped' | 'delivered'

export interface Order {
  id: string
  createdAt: string
  designId: string
  designName: string
  state: DesignState
  addons: string[]
  customer: {
    name: string
    phone: string
    whatsapp: boolean
    district: string
    address: string
    recipient?: string
    occasionDate?: string
    giftNote?: string
  }
  payment: { method: string; paid: number; due: number }
  total: number
  status: OrderStatus
  history: { status: OrderStatus; at: string }[]
  craftPhotos: string[]
  feedback?: { kind: 'love' | 'change'; note?: string; at: string }
  courier?: string
  tracking?: string
}

export interface Settings {
  sizePrices: Record<SizeId, number>
  addons: { id: string; name: string; price: number; desc: string }[]
  whatsapp: string // business number, 8801XXXXXXXXX
  dailyCapacity: number
  craftDays: number
  advance: number
}

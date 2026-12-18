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

export type OrderStatus =
  | 'new' // waiting for the payment check
  | 'paid'
  | 'printing'
  | 'crafting'
  | 'photo-sent'
  | 'shipped'
  | 'delivered'
  | 'cancelled'

export type PayMethod = 'bkash' | 'nagad'
export type PayPlan = 'full' | 'advance' // advance = part now, rest cash on delivery

export interface Payment {
  method: PayMethod
  plan: PayPlan
  amount: number // what the customer should send now
  trxid: string
  sender: string // number the money was sent from
  status: 'submitted' | 'approved' | 'rejected'
  note?: string // reason when rejected
  reviewedBy?: string
  reviewedAt?: string
  provider: string // 'manual' now; a gateway name later
  paid: number
  due: number // cash to collect on delivery
}

export interface Customer {
  name: string
  phone: string
  whatsapp: boolean
  district: string
  address: string
  recipient?: string
  occasionDate?: string
  giftNote?: string
}

export interface OrderEvent {
  status: OrderStatus
  at: string
  by?: string
  note?: string
}

export interface Order {
  id: string
  createdAt: string
  designId: string
  designName: string
  state: DesignState
  addons: string[] // add-on names, for people
  addonIds: string[]
  customer: Customer
  payment: Payment
  subtotal: number
  delivery: number
  total: number
  status: OrderStatus
  history: OrderEvent[]
  craftPhotos: string[]
  feedback?: { kind: 'love' | 'change'; note?: string; at: string }
  courier?: string
  tracking?: string
  photosDeletedAt?: string
}

export interface MessageLog {
  id: number
  orderId: string
  channel: 'whatsapp' | 'sms'
  to: string
  body: string
  mode: 'manual' | 'api'
  staff?: string
  at: string
}

export type StaffRole = 'owner' | 'designer' | 'crafter' | 'delivery'
export interface Staff {
  id: number
  username: string
  name: string
  role: StaffRole
  active: boolean
}

export interface Settings {
  sizePrices: Record<SizeId, number>
  addons: { id: string; name: string; price: number; desc: string }[]
  whatsapp: string // business number, 8801XXXXXXXXX
  dailyCapacity: number
  craftDays: number
  advance: number
  delivery: { dhaka: number; outside: number }
  payNumbers: { bkash: string; nagad: string }
  payType: 'send-money' | 'payment' // personal number or merchant number
}

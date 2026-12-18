import type { DesignState, ElementDef, PayPlan, Settings } from './types'

export function priceOf(s: DesignState, settings: Settings, elements: ElementDef[], addons: string[] = []) {
  const base = settings.sizePrices[s.size]
  const extras = Object.values(s.elements)
    .map((id) => elements.find((e) => e.id === id))
    .filter((e): e is ElementDef => !!e && e.price > 0)
  const extraSum = extras.reduce((a, e) => a + e.price, 0)
  const addonRows = settings.addons.filter((a) => addons.includes(a.id))
  const addonSum = addonRows.reduce((a, x) => a + x.price, 0)
  return { base, extras, extraSum, addonRows, addonSum, total: base + extraSum + addonSum }
}

export const deliveryFee = (district: string, settings: Settings) =>
  district === 'Dhaka' ? settings.delivery.dhaka : settings.delivery.outside

/** Full price of an order, and what the customer sends now for the chosen plan. */
export function orderTotals(s: DesignState, settings: Settings, elements: ElementDef[], addons: string[], district: string, plan: PayPlan) {
  const p = priceOf(s, settings, elements, addons)
  const delivery = deliveryFee(district, settings)
  const total = p.total + delivery
  const payNow = plan === 'advance' ? Math.min(settings.advance, total) : total
  return { ...p, subtotal: p.total, delivery, total, payNow, due: total - payNow }
}

/** bKash TrxIDs are 10 characters and Nagad's 8, letters and digits. Allow a little room. */
export const validTrxId = (t: string) => /^[A-Z0-9]{8,12}$/.test(t.trim().toUpperCase())

import type { DesignState, ElementDef, Settings } from './types'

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

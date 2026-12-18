import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { jsPDF } from 'jspdf'
import ShadowboxSVG, { layoutFor, type SvgProps } from '../components/ShadowboxSVG'
import { SIZES } from '../../shared/catalog'
import { MATERIAL_LABEL } from '../../shared/elements'
import { EMBED_FONT_CSS } from './fonts'
import type { Background, DesignState, ElementDef, Order } from '../../shared/types'
import { tk } from '../../shared/util'

interface Ctx {
  photoSrc: Record<string, string | undefined>
  elements: ElementDef[]
  backgrounds: Background[]
}

// A picture drawn inside an SVG image can't load other files, so uploaded
// element and background artwork is turned into data URLs first.
const inlined = new Map<string, string>()
async function inline(src?: string) {
  if (!src || src.startsWith('data:')) return src
  if (!inlined.has(src)) {
    const res = await fetch(src)
    if (!res.ok) return undefined
    const blob = await res.blob()
    inlined.set(src, await new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => bad(r.error); r.readAsDataURL(blob) }))
  }
  return inlined.get(src)
}
async function inlineAssets(state: DesignState, ctx: Ctx): Promise<Ctx> {
  const used = new Set(Object.values(state.elements))
  const elements = await Promise.all(ctx.elements.map(async (e) => (used.has(e.id) && e.src ? { ...e, src: await inline(e.src) } : e)))
  const backgrounds = await Promise.all(ctx.backgrounds.map(async (b) => (b.id === state.bg && b.src ? { ...b, src: await inline(b.src) } : b)))
  return { ...ctx, elements, backgrounds }
}

/** Renders the design to a PNG/JPEG data URL at the given pixel width. */
export async function rasterize(state: DesignState, ctxIn: Ctx, px: number, opts: Partial<SvgProps> = {}, type = 'image/jpeg') {
  const ctx = await inlineAssets(state, ctxIn)
  const svg = renderToStaticMarkup(
    createElement(ShadowboxSVG, { state, ...ctx, fontCss: EMBED_FONT_CSS, width: px, ...opts }),
  )
  const blob = new Blob([svg], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.decoding = 'sync'
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('render failed')); img.src = url })
    // Give embedded fonts a moment to settle in some browsers.
    await new Promise((r) => setTimeout(r, 60))
    const k = img.naturalHeight / img.naturalWidth || 1
    const c = document.createElement('canvas')
    c.width = px
    c.height = Math.round(px * k)
    const g = c.getContext('2d')!
    g.fillStyle = '#fff'
    g.fillRect(0, 0, c.width, c.height)
    g.drawImage(img, 0, 0, c.width, c.height)
    return { data: c.toDataURL(type, 0.9), w: c.width, h: c.height }
  } finally {
    URL.revokeObjectURL(url)
  }
}

const WATERMARK = 'PROOF · NOT FOR PRINT'

/** Customer proof: watermarked picture plus a summary, on one A4 page. */
export async function proofPdf(state: DesignState, ctx: Ctx, info: { designName: string; total: number; ref: string; addons: string[] }) {
  const img = await rasterize(state, ctx, 1100, { mode: 'preview', showFrame: true, watermark: WATERMARK })
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  pdf.setFillColor(253, 246, 240)
  pdf.rect(0, 0, 210, 297, 'F')
  pdf.setTextColor(60, 40, 30)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(18)
  pdf.text('Shadowbox by Memory Lane', 15, 18)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(10)
  pdf.text(`Design proof ${info.ref} · ${new Date().toLocaleDateString('en-GB')}`, 15, 25)
  const maxW = 150, maxH = 175
  const k = Math.min(maxW / img.w, maxH / img.h)
  const w = img.w * k, h = img.h * k
  pdf.addImage(img.data, 'JPEG', (210 - w) / 2, 32, w, h)
  let y = 32 + h + 10
  pdf.setFontSize(11)
  const rows: [string, string][] = [
    ['Design', info.designName],
    ['Size', SIZES[state.size].label],
    ['Title', `${state.title} / ${state.subtitle}`],
    ...(state.size !== 'round' ? [['Date block', `${state.day} ${state.month}`] as [string, string]] : []),
    ['Book names', state.books.join(', ')],
    ['Note', state.note],
    ['Add-ons', info.addons.length ? info.addons.join(', ') : 'None'],
    ['Total', tk(info.total)],
  ]
  for (const [a, b] of rows) {
    pdf.setFont('helvetica', 'bold'); pdf.text(a, 20, y)
    pdf.setFont('helvetica', 'normal'); pdf.text(pdf.splitTextToSize(b.replace(/৳/g, 'Tk '), 130), 60, y)
    y += 7
  }
  pdf.setFontSize(9)
  pdf.setTextColor(120, 100, 90)
  pdf.text('Colours may look slightly different on paper. The real box is handmade with 3D layers.', 20, 287)
  return pdf.output('blob')
}

/** Workshop print pack: real-size artwork with bleed and crop marks, a cut sheet and a pick list. */
export async function printPack(order: Order, ctx: Ctx) {
  const s = order.state
  const z = SIZES[s.size]
  const bleed = 3
  const pageW = z.mmW + 30, pageH = z.mmH + 30
  const pdf = new jsPDF({ unit: 'mm', format: [pageW, pageH], orientation: pageW > pageH ? 'l' : 'p' })
  const px = Math.min(4200, Math.round((z.mmW / 25.4) * 300))
  const art = await rasterize(s, ctx, px, { mode: 'print', showFrame: false }, 'image/jpeg')
  const ox = 15, oy = 15
  pdf.addImage(art.data, 'JPEG', ox, oy, z.mmW, z.mmH)
  // Bleed guide and crop marks.
  pdf.setDrawColor(0)
  pdf.setLineWidth(0.2)
  const marks: [number, number, number, number][] = [
    [ox, oy - bleed - 8, ox, oy - bleed], [ox + z.mmW, oy - bleed - 8, ox + z.mmW, oy - bleed],
    [ox, oy + z.mmH + bleed, ox, oy + z.mmH + bleed + 8], [ox + z.mmW, oy + z.mmH + bleed, ox + z.mmW, oy + z.mmH + bleed + 8],
    [ox - bleed - 8, oy, ox - bleed, oy], [ox - bleed - 8, oy + z.mmH, ox - bleed, oy + z.mmH],
    [ox + z.mmW + bleed, oy, ox + z.mmW + bleed + 8, oy], [ox + z.mmW + bleed, oy + z.mmH, ox + z.mmW + bleed + 8, oy + z.mmH],
  ]
  marks.forEach(([a, b, c, d]) => pdf.line(a, b, c, d))
  pdf.setFontSize(7)
  pdf.text(`${order.id} · ${z.label} · ${order.designName} · full artwork ${z.mmW}×${z.mmH} mm`, ox, pageH - 4)

  // Cut sheet: each photo at its real size with a cut line, for mounting on foam/PVC.
  const L = layoutFor(s)
  const mm = z.mmW / L.W
  pdf.addPage([210, 297], 'p')
  pdf.setFontSize(12)
  pdf.text(`${order.id} · Photo cut sheet (real size)`, 10, 12)
  let x = 10, y = 20, rowH = 0
  const pieces = [{ key: 'main', b: L.main }, ...L.grid.map((g) => ({ key: g.key, b: g }))]
  for (const p of pieces) {
    const ref = s.photos[p.key]
    const src = ref ? ctx.photoSrc[ref.id] : undefined
    const w = p.b.w * mm, h = p.b.h * mm
    if (x + w > 200) { x = 10; y += rowH + 6; rowH = 0 }
    if (y + h > 285) { pdf.addPage([210, 297], 'p'); x = 10; y = 20; rowH = 0 }
    if (src) {
      const cropped = await cropTo(src, ref!, w / h)
      pdf.addImage(cropped, 'JPEG', x, y, w, h)
    } else {
      pdf.setFillColor(235, 235, 235); pdf.rect(x, y, w, h, 'F')
    }
    pdf.setLineDashPattern([1.5, 1], 0)
    pdf.rect(x - 0.5, y - 0.5, w + 1, h + 1)
    pdf.setLineDashPattern([], 0)
    pdf.setFontSize(6)
    pdf.text(p.key === 'main' ? 'Main cut-out' : p.key.toUpperCase(), x, y + h + 3)
    x += w + 6
    rowH = Math.max(rowH, h + 3)
  }

  // Pick list for the workshop.
  pdf.addPage([210, 297], 'p')
  pdf.setFontSize(16)
  pdf.text(`${order.id} · Workshop pick list`, 15, 20)
  pdf.setFontSize(11)
  let yy = 32
  const line = (a: string, b: string) => {
    pdf.setFont('helvetica', 'bold'); pdf.text(a, 15, yy)
    pdf.setFont('helvetica', 'normal'); const t = pdf.splitTextToSize(b, 130); pdf.text(t, 65, yy)
    yy += 7 * t.length
  }
  line('Customer', `${order.customer.name} · ${order.customer.phone}`)
  line('Size', z.label)
  line('Background', ctx.backgrounds.find((b) => b.id === s.bg)?.name ?? s.bg)
  line('Accent colour', s.accent)
  line('Title', s.title)
  line('Subtitle', s.subtitle)
  if (s.size !== 'round') line('Date block', `${s.day} ${s.month}`)
  line('Book spines', s.books.join(' | '))
  line('Note', s.note)
  yy += 4
  pdf.setFont('helvetica', 'bold'); pdf.text('Physical elements', 15, yy); yy += 8
  for (const [slot, id] of Object.entries(s.elements)) {
    const el = ctx.elements.find((e) => e.id === id)
    line(`  [ ] ${slot}`, el ? `${el.name} (${MATERIAL_LABEL[el.material]})` : id)
  }
  yy += 4
  line('Add-ons', order.addons.join(', ') || 'None')
  if (order.customer.giftNote) line('Gift card', order.customer.giftNote)
  return pdf.output('blob')
}

/** Crops a photo the same way the design shows it (zoom + pan), for the cut sheet. */
async function cropTo(src: string, ref: { zoom: number; x: number; y: number }, aspect: number) {
  const img = new Image()
  await new Promise<void>((r, j) => { img.onload = () => r(); img.onerror = j; img.src = src })
  const ia = img.width / img.height
  let cw = img.width, ch = img.height
  if (ia > aspect) cw = ch * aspect
  else ch = cw / aspect
  const z = Math.max(1, ref.zoom)
  const vw = cw / z, vh = ch / z
  const cx = img.width / 2 + (ref.x * (cw - vw)) / 2
  const cy = img.height / 2 + (ref.y * (ch - vh)) / 2
  const c = document.createElement('canvas')
  c.width = Math.min(1600, Math.round(vw))
  c.height = Math.round(c.width / aspect)
  c.getContext('2d')!.drawImage(img, cx - vw / 2, cy - vh / 2, vw, vh, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.9)
}

import type { ReactElement, ReactNode } from 'react'
import { ART } from '../data/elements'
import { BACKGROUNDS, SIZES } from '../../shared/catalog'
import type { Background, DesignState, ElementDef, SlotKey } from '../../shared/types'

export type Tap =
  | { kind: 'photo'; key: string }
  | { kind: 'text'; key: string }
  | { kind: 'element'; key: SlotKey }
  | { kind: 'bg' }

interface Box { x: number; y: number; w: number; h: number }

export interface Layout {
  W: number
  H: number
  round: boolean
  calendar?: Box
  grid: (Box & { key: string })[]
  main: Box
  plaque: Box
  slots: Record<SlotKey, Box>
  cabinet?: Box
  books: Box
  note: Box
  board?: Box
}

/** All positions are in design units: 1000 units = frame width. */
export function layoutFor(s: DesignState): Layout {
  if (s.size === 'round') {
    return {
      W: 1000, H: 1000, round: true, grid: [],
      board: { x: 270, y: 90, w: 460, h: 190 },
      main: { x: 200, y: 310, w: 300, h: 300 },
      note: { x: 545, y: 330, w: 250, h: 200 },
      plaque: { x: 0, y: 0, w: 0, h: 0 },
      books: { x: 400, y: 600, w: 200, h: 90 },
      slots: {
        top: { x: 735, y: 300, w: 80, h: 80 },
        plant: { x: 200, y: 540, w: 160, h: 160 },
        shelf: { x: 640, y: 540, w: 160, h: 160 },
        accent: { x: 430, y: 735, w: 140, h: 110 },
      },
    }
  }
  const tall = s.size !== '8x8'
  const H = tall ? 1414 : 1000
  const dy = H - 1000
  const rows = s.size === 'a3' ? 5 : tall ? 4 : 3
  const gx = 330, gy = 50, gw = 620, gh = 470 + dy
  const gap = 22
  const tw = (gw - gap * 2) / 3
  const th = (gh - gap * (rows - 1)) / rows
  const grid = Array.from({ length: rows * 3 }, (_, i) => ({
    key: 'p' + (i + 1),
    x: gx + (i % 3) * (tw + gap),
    y: gy + Math.floor(i / 3) * (th + gap),
    w: tw,
    h: th,
  }))
  return {
    W: 1000, H, round: false, grid,
    calendar: { x: 55, y: 55, w: 120, h: 135 },
    main: { x: 470, y: 560 + dy, w: 420, h: 280 },
    plaque: { x: 420, y: 805 + dy, w: 520, h: 150 },
    cabinet: { x: 45, y: 560 + dy, w: 340, h: 390 },
    books: { x: 70, y: 600 + dy, w: 170, h: 140 },
    note: { x: 85, y: 775 + dy, w: 260, h: 80 },
    slots: {
      top: { x: 195, y: 70, w: 95, h: 95 },
      shelf: { x: 60, y: 420 + dy, w: 130, h: 140 },
      plant: { x: 215, y: 430 + dy, w: 130, h: 130 },
      accent: { x: 385, y: 735 + dy, w: 100, h: 85 },
    },
  }
}

/** Font size that keeps a line of text inside maxW. */
function fit(text: string, base: number, maxW: number, k = 0.55) {
  return Math.min(base, maxW / Math.max(1, text.length * k))
}

function BgDefs({ bg }: { bg: Background }) {
  switch (bg.id) {
    case 'wood':
      return (
        <pattern id="bgp" width="120" height="1000" patternUnits="userSpaceOnUse">
          <rect width="120" height="1000" fill="#9a6a45" />
          <rect width="58" height="1000" fill="#a87751" />
          <path d="M58 0 V1000 M118 0 V1000" stroke="#6e4528" strokeWidth="4" />
          <path d="M20 200 q8 30 0 60 M84 600 q8 30 0 60" stroke="#80532f" strokeWidth="3" fill="none" />
        </pattern>
      )
    case 'hearts':
      return (
        <pattern id="bgp" width="110" height="110" patternUnits="userSpaceOnUse">
          <rect width="110" height="110" fill="#f8dbe3" />
          <path d="M30 40 c-10-8-18 0-10 8 l10 9 10-9 c8-8 0-16-10-8z" fill="#f29bb2" />
          <path d="M84 92 c-7-6-13 0-7 6 l7 6 7-6 c6-6 0-12-7-6z" fill="#ffffff" />
        </pattern>
      )
    case 'dots':
      return (
        <pattern id="bgp" width="70" height="70" patternUnits="userSpaceOnUse">
          <rect width="70" height="70" fill="#fdf1f4" />
          <circle cx="18" cy="18" r="7" fill="#f4b6c6" />
          <circle cx="53" cy="53" r="7" fill="#bfe0f2" />
        </pattern>
      )
    case 'stars':
      return (
        <pattern id="bgp" width="140" height="140" patternUnits="userSpaceOnUse">
          <rect width="140" height="140" fill="#1f2a4d" />
          <path d="M30 20 l4 10 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1z" fill="#f6c431" />
          <circle cx="100" cy="90" r="3" fill="#fff" />
          <circle cx="70" cy="40" r="2" fill="#fff" />
          <circle cx="20" cy="110" r="2.5" fill="#f6c431" />
        </pattern>
      )
    case 'grid':
      return (
        <pattern id="bgp" width="50" height="50" patternUnits="userSpaceOnUse">
          <rect width="50" height="50" fill="#f4f6ef" />
          <path d="M50 0 H0 V50" stroke="#c9d6c2" strokeWidth="2" fill="none" />
        </pattern>
      )
    case 'chalk':
      return (
        <pattern id="bgp" width="200" height="200" patternUnits="userSpaceOnUse">
          <rect width="200" height="200" fill="#2f4f3e" />
          <path d="M20 40 q30-10 60 0 M120 150 q30-10 60 0" stroke="#4d6d5c" strokeWidth="3" fill="none" />
        </pattern>
      )
    default:
      if (bg.kind === 'image' && bg.src)
        return (
          <pattern id="bgp" width="1" height="1" patternContentUnits="objectBoundingBox">
            <image href={bg.src} width="1" height="1" preserveAspectRatio="xMidYMid slice" />
          </pattern>
        )
      return null
  }
}

function Sample({ b, i }: { b: Box; i: number }) {
  // Illustrated stand-in photo so a design never looks empty.
  const hues = [200, 340, 30, 160, 260, 10, 190, 300, 45, 120, 220, 0, 280, 80, 170]
  const h = hues[i % hues.length]
  return (
    <g>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={`hsl(${h} 60% 82%)`} />
      <circle cx={b.x + b.w * 0.72} cy={b.y + b.h * 0.3} r={b.h * 0.12} fill={`hsl(${(h + 40) % 360} 85% 70%)`} />
      <path
        d={`M${b.x} ${b.y + b.h * 0.8} Q${b.x + b.w * 0.3} ${b.y + b.h * 0.45} ${b.x + b.w * 0.55} ${b.y + b.h * 0.72} T${b.x + b.w} ${b.y + b.h * 0.6} V${b.y + b.h} H${b.x}Z`}
        fill={`hsl(${h} 45% 55%)`}
      />
    </g>
  )
}

function Person({ b, accent }: { b: Box; accent: string }) {
  const cx = b.x + b.w / 2
  const fig = (x: number, s: number, c: string) => (
    <g key={x}>
      <circle cx={x} cy={b.y + b.h * 0.36} r={b.h * 0.13 * s} fill="#e8c4a6" />
      <path d={`M${x - b.h * 0.13 * s} ${b.y + b.h * 0.27} q${b.h * 0.13 * s} -${b.h * 0.16 * s} ${b.h * 0.26 * s} 0`} fill="#3b2a20" />
      <rect x={x - b.h * 0.2 * s} y={b.y + b.h * 0.52} width={b.h * 0.4 * s} height={b.h * 0.5} rx={b.h * 0.15 * s} fill={c} />
    </g>
  )
  return (
    <g>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#fdf0e6" />
      {fig(cx - b.w * 0.17, 1, accent)}
      {fig(cx + b.w * 0.17, 0.95, '#7ec8e3')}
    </g>
  )
}

export interface SvgProps {
  state: DesignState
  photoSrc?: Record<string, string | undefined>
  elements?: ElementDef[]
  backgrounds?: Background[]
  mode?: 'preview' | 'print'
  showFrame?: boolean
  watermark?: string
  onTap?: (t: Tap) => void
  active?: string
  fontCss?: string
  className?: string
  width?: number | string
}

export default function ShadowboxSVG({
  state: s,
  photoSrc = {},
  elements = [],
  backgrounds = BACKGROUNDS,
  mode = 'preview',
  showFrame = mode === 'preview',
  watermark,
  onTap,
  active,
  fontCss,
  className,
  width,
}: SvgProps) {
  const L = layoutFor(s)
  const bg = backgrounds.find((b) => b.id === s.bg) ?? BACKGROUNDS[0]
  const fill = bg.kind === 'color' ? bg.color : 'url(#bgp)'
  const pad = showFrame ? (L.round ? 30 : 60) : 0
  const vb = `${-pad} ${-pad} ${L.W + pad * 2} ${L.H + pad * 2}`
  const preview = mode === 'preview'
  const tap = (t: Tap) => (onTap ? { onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); onTap(t) }, style: { cursor: 'pointer' } } : {})
  const ring = (id: string, b: Box, r = 8): ReactNode =>
    preview && active === id ? (
      <rect x={b.x - 8} y={b.y - 8} width={b.w + 16} height={b.h + 16} rx={r + 6} fill="none" stroke="#ff4d8d" strokeWidth="7" strokeDasharray="18 10" pointerEvents="none" />
    ) : null

  const photo = (key: string, b: Box, i: number, clip: string, isMain = false) => {
    const ref = s.photos[key]
    const src = ref ? photoSrc[ref.id] : undefined
    let content: ReactElement
    if (src && ref) {
      const z = Math.max(1, ref.zoom)
      const w = b.w * z, h = b.h * z
      const x = b.x - (w - b.w) / 2 - (ref.x * (w - b.w)) / 2
      const y = b.y - (h - b.h) / 2 - (ref.y * (h - b.h)) / 2
      content = <image href={src} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice" />
    } else if (mode === 'print') {
      content = <g><rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#eee" /><text x={b.x + b.w / 2} y={b.y + b.h / 2} fontSize="22" textAnchor="middle" fill="#999" fontFamily="Nunito">Photo missing</text></g>
    } else content = isMain ? <Person b={b} accent={s.accent} /> : <Sample b={b} i={i} />
    return (
      <g {...tap({ kind: 'photo', key })}>
        <g clipPath={`url(#${clip})`}>{content}</g>
        {preview && !src && onTap && (
          <g pointerEvents="none" opacity="0.92">
            <circle cx={b.x + b.w - 26} cy={b.y + 26} r="18" fill="#fff" />
            <path d={`M${b.x + b.w - 26} ${b.y + 17} v18 M${b.x + b.w - 35} ${b.y + 26} h18`} stroke="#ff4d8d" strokeWidth="4" strokeLinecap="round" />
          </g>
        )}
      </g>
    )
  }

  const element = (key: SlotKey, b: Box) => {
    const id = s.elements[key]
    const el = elements.find((e) => e.id === id)
    const art = ART[id]
    return (
      <g {...tap({ kind: 'element', key })}>
        <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="transparent" />
        {el?.src ? (
          <image href={el.src} x={b.x} y={b.y} width={b.w} height={b.h} preserveAspectRatio="xMidYMid meet" />
        ) : art ? (
          <g transform={`translate(${b.x} ${b.y}) scale(${b.w / 100} ${b.h / 100})`} filter="url(#soft)">{art}</g>
        ) : null}
        {ring('el-' + key, b)}
      </g>
    )
  }

  const text = (key: string, children: ReactNode) => <g {...tap({ kind: 'text', key })}>{children}</g>

  const clipDefs = (
    <>
      {L.grid.map((g) => (
        <clipPath id={'c' + g.key} key={g.key}>
          <rect x={g.x + 14} y={g.y + 14} width={g.w - 28} height={g.h - 28} />
        </clipPath>
      ))}
      <clipPath id="cmain">
        {L.round ? (
          <rect x={L.main.x + 16} y={L.main.y + 16} width={L.main.w - 32} height={L.main.h - 62} />
        ) : (
          <path d={archPath(L.main)} />
        )}
      </clipPath>
      <clipPath id="cround"><circle cx="500" cy="500" r="500" /></clipPath>
    </>
  )

  const inner = (b: Box, d = 14) => ({ x: b.x + d, y: b.y + d, w: b.w - d * 2, h: b.h - d * 2 })
  const titleFont = "'Pacifico', cursive"
  const bodyFont = "'Nunito', sans-serif"
  const handFont = "'Patrick Hand', cursive"

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={vb}
      className={className}
      width={width}
      role="img"
      aria-label={`${s.title} shadowbox preview`}
      onClick={onTap ? () => onTap({ kind: 'bg' }) : undefined}
      style={{ display: 'block', userSelect: 'none' }}
    >
      <defs>
        {fontCss && <style>{fontCss}</style>}
        <BgDefs bg={bg} />
        {clipDefs}
        <filter id="soft" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="3" dy="5" stdDeviation="4" floodOpacity="0.22" />
        </filter>
        <filter id="lift" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="4" dy="8" stdDeviation="7" floodOpacity="0.25" />
        </filter>
        <linearGradient id="woodf" x1="0" x2="1">
          <stop offset="0" stopColor="#d9b68a" />
          <stop offset="0.5" stopColor="#e9cfa6" />
          <stop offset="1" stopColor="#d3ad7f" />
        </linearGradient>
      </defs>

      {showFrame && !L.round && (
        <g>
          <rect x={-pad} y={-pad} width={L.W + pad * 2} height={L.H + pad * 2} rx="10" fill="url(#woodf)" />
          <rect x={-pad + 10} y={-pad + 10} width={L.W + pad * 2 - 20} height={L.H + pad * 2 - 20} rx="6" fill="none" stroke="#c49a6c" strokeWidth="3" />
        </g>
      )}
      {showFrame && L.round && <circle cx="500" cy="500" r={500 + pad} fill="#e9d3b4" />}

      <g clipPath={L.round ? 'url(#cround)' : undefined}>
        <rect x="0" y="0" width={L.W} height={L.H} fill={fill} />
        {showFrame && !L.round && (
          <path d={`M0 0 H${L.W} L${L.W - 24} 24 H24 V${L.H - 24} L0 ${L.H}Z`} fill="#000" opacity="0.07" pointerEvents="none" />
        )}
        {ring('bg', { x: 6, y: 6, w: L.W - 12, h: L.H - 12 })}

        {L.round ? (
          <>
            {/* Chalkboard title */}
            {text('title', (
              <g filter="url(#lift)">
                <rect x={L.board!.x} y={L.board!.y} width={L.board!.w} height={L.board!.h} rx="10" fill={s.accent} stroke="#c49a6c" strokeWidth="14" />
                <text x={500} y={L.board!.y + L.board!.h / 2 + 10} textAnchor="middle" fill="#fff" fontFamily={titleFont} fontSize={fit(s.title, 54, L.board!.w - 60)}>{s.title}</text>
                <text x={500} y={L.board!.y + L.board!.h - 28} textAnchor="middle" fill="#fffbe6" fontFamily={bodyFont} fontWeight="700" fontSize={fit(s.subtitle, 26, L.board!.w - 80, 0.5)}>{s.subtitle}</text>
                {ring('text-title', L.board!)}
              </g>
            ))}
            {/* Polaroid photo */}
            <g filter="url(#lift)">
              <rect x={L.main.x} y={L.main.y} width={L.main.w} height={L.main.h} fill="#fff" transform={`rotate(-4 ${L.main.x + L.main.w / 2} ${L.main.y + L.main.h / 2})`} />
            </g>
            <g transform={`rotate(-4 ${L.main.x + L.main.w / 2} ${L.main.y + L.main.h / 2})`}>
              {photo('main', inner(L.main, 16), 0, 'cmain', true)}
            </g>
            {ring('photo-main', L.main)}
            {/* Note card */}
            {text('note', (
              <g filter="url(#soft)">
                <rect x={L.note.x} y={L.note.y} width={L.note.w} height={L.note.h} rx="6" fill="#fffdf4" stroke="#e5d6b8" strokeWidth="3" transform={`rotate(3 ${L.note.x + L.note.w / 2} ${L.note.y + L.note.h / 2})`} />
                <WrapText b={inner(L.note, 22)} text={s.note} font={handFont} size={34} color="#3b2a20" />
                {ring('text-note', L.note)}
              </g>
            ))}
            {/* Desk */}
            <rect x="120" y="690" width="760" height="40" rx="6" fill="#c49a6c" filter="url(#lift)" />
            <rect x="160" y="730" width="680" height="130" fill="#d9b68a" />
            {text('books', (
              <g>
                {s.books.map((b, i) => (
                  <g key={i} filter="url(#soft)">
                    <rect x={L.books.x + i * 6} y={L.books.y + 60 - i * 30} width={L.books.w - i * 12} height={30} rx="3" fill={['#2a9d8f', '#e76f51', '#264653'][i]} />
                    <text x={L.books.x + L.books.w / 2} y={L.books.y + 81 - i * 30} textAnchor="middle" fill="#fff" fontFamily={bodyFont} fontWeight="800" fontSize={fit(b, 18, L.books.w - 30, 0.6)}>{b}</text>
                  </g>
                ))}
                {ring('text-books', L.books)}
              </g>
            ))}
            {element('plant', L.slots.plant)}
            {element('shelf', L.slots.shelf)}
            {element('accent', L.slots.accent)}
            {element('top', L.slots.top)}
          </>
        ) : (
          <>
            {/* Calendar block */}
            {text('date', (
              <g filter="url(#soft)">
                <rect x={L.calendar!.x} y={L.calendar!.y} width={L.calendar!.w} height={L.calendar!.h} rx="10" fill="#fff" />
                <rect x={L.calendar!.x} y={L.calendar!.y} width={L.calendar!.w} height="38" rx="10" fill={s.accent} />
                <rect x={L.calendar!.x} y={L.calendar!.y + 26} width={L.calendar!.w} height="12" fill={s.accent} />
                <text x={L.calendar!.x + L.calendar!.w / 2} y={L.calendar!.y + 28} textAnchor="middle" fill="#fff" fontFamily={bodyFont} fontWeight="800" fontSize="22">{s.month}</text>
                <text x={L.calendar!.x + L.calendar!.w / 2} y={L.calendar!.y + 112} textAnchor="middle" fill="#2b2d42" fontFamily={bodyFont} fontWeight="900" fontSize="62">{s.day}</text>
                {ring('text-date', L.calendar!)}
              </g>
            ))}
            {element('top', L.slots.top)}
            {/* Mini photo wall */}
            {L.grid.map((g, i) => (
              <g key={g.key}>
                <rect x={g.x} y={g.y} width={g.w} height={g.h} fill="#1d1d1f" filter="url(#soft)" />
                <rect x={g.x + 8} y={g.y + 8} width={g.w - 16} height={g.h - 16} fill="#fff" />
                {photo(g.key, inner(g), i + 1, 'c' + g.key)}
                {ring('photo-' + g.key, g, 2)}
              </g>
            ))}
            {/* Cabinet with books and note */}
            <g filter="url(#lift)">
              <rect x={L.cabinet!.x} y={L.cabinet!.y} width={L.cabinet!.w} height={L.cabinet!.h} rx="6" fill="#fbfbf8" stroke="#dcdad2" strokeWidth="3" />
              <rect x={L.cabinet!.x + 18} y={L.cabinet!.y + 20} width={L.cabinet!.w - 36} height="170" fill="#efede6" />
              <rect x={L.cabinet!.x + 18} y={L.cabinet!.y + 205} width={L.cabinet!.w - 36} height="95" fill="#efede6" />
              <rect x={L.cabinet!.x + 18} y={L.cabinet!.y + 315} width={L.cabinet!.w - 36} height="58" fill="#f6f5f0" stroke="#dcdad2" strokeWidth="3" />
              <rect x={L.cabinet!.x + L.cabinet!.w / 2 - 30} y={L.cabinet!.y + 338} width="60" height="10" rx="5" fill="#d0cdc2" />
            </g>
            {text('books', (
              <g>
                {s.books.map((b, i) => {
                  const bx = L.books.x + i * 52
                  const by = L.books.y + 20
                  return (
                    <g key={i}>
                      <rect x={bx} y={by + (i === 1 ? -10 : 0)} width="46" height={150 - (i === 1 ? -10 : 0)} rx="3" fill={['#264653', '#e76f51', '#2a9d8f'][i]} />
                      <text
                        transform={`translate(${bx + 31} ${by + 75}) rotate(-90)`}
                        textAnchor="middle"
                        fill="#fff"
                        fontFamily={bodyFont}
                        fontWeight="800"
                        fontSize={fit(b, 22, 130, 0.6)}
                      >{b}</text>
                    </g>
                  )
                })}
                <rect x={L.books.x + 165} y={L.books.y + 140} width="110" height="30" rx="3" fill="#f4a261" />
                <rect x={L.books.x + 172} y={L.books.y + 112} width="96" height="28" rx="3" fill="#8e7cc3" />
                {ring('text-books', { x: L.books.x, y: L.books.y, w: 280, h: 175 })}
              </g>
            ))}
            {text('note', (
              <g>
                <rect x={L.note.x} y={L.note.y} width={L.note.w} height={L.note.h} rx="4" fill="#ffd34d" filter="url(#soft)" />
                <WrapText b={inner(L.note, 10)} text={s.note} font={handFont} size={28} color="#3b2a20" />
                {ring('text-note', L.note)}
              </g>
            ))}
            {element('shelf', L.slots.shelf)}
            {element('plant', L.slots.plant)}
            {/* Main cut-out */}
            <path d={archPath(L.main, 14)} fill="#fff" filter="url(#lift)" />
            {photo('main', L.main, 0, 'cmain', true)}
            {ring('photo-main', L.main, 30)}
            {/* Title plaque */}
            {text('title', (
              <g filter="url(#lift)">
                <rect x={L.plaque.x} y={L.plaque.y} width={L.plaque.w} height={L.plaque.h} rx="40" fill="#fff" />
                <rect x={L.plaque.x + 10} y={L.plaque.y + 10} width={L.plaque.w - 20} height={L.plaque.h - 20} rx="32" fill={s.accent} />
                <text x={L.plaque.x + L.plaque.w / 2} y={L.plaque.y + 82} textAnchor="middle" fill="#fff" fontFamily={titleFont} fontSize={fit(s.title, 56, L.plaque.w - 70)}>{s.title}</text>
                <text x={L.plaque.x + L.plaque.w / 2} y={L.plaque.y + 122} textAnchor="middle" fill="#fff" fontFamily={bodyFont} fontWeight="700" fontSize={fit(s.subtitle, 26, L.plaque.w - 90, 0.5)}>{s.subtitle}</text>
                {ring('text-title', L.plaque, 40)}
              </g>
            ))}
            {element('accent', L.slots.accent)}
          </>
        )}
      </g>

      {watermark && <Watermark W={L.W} H={L.H} text={watermark} />}
    </svg>
  )
}

function archPath(b: Box, grow = 0) {
  const x = b.x - grow, y = b.y - grow, w = b.w + grow * 2, h = b.h + grow * 2
  const r = Math.min(90, w / 2)
  return `M${x} ${y + h} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h}Z`
}

/** Wraps short text into up to 3 centred lines (SVG has no auto wrap). */
function WrapText({ b, text, font, size, color }: { b: Box; text: string; font: string; size: number; color: string }) {
  const words = text.split(/\s+/).filter(Boolean)
  let fs = size
  let lines: string[] = []
  for (; fs > 12; fs -= 2) {
    const perLine = Math.floor(b.w / (fs * 0.48))
    lines = []
    let cur = ''
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > perLine && cur) { lines.push(cur); cur = w } else cur = (cur + ' ' + w).trim()
    }
    if (cur) lines.push(cur)
    if (lines.length * fs * 1.15 <= b.h) break
  }
  const top = b.y + b.h / 2 - ((lines.length - 1) * fs * 1.15) / 2 + fs * 0.35
  return (
    <text textAnchor="middle" fill={color} fontFamily={font} fontSize={fs}>
      {lines.map((l, i) => (
        <tspan key={i} x={b.x + b.w / 2} y={top + i * fs * 1.15}>{l}</tspan>
      ))}
    </text>
  )
}

function Watermark({ W, H, text }: { W: number; H: number; text: string }) {
  const rows = Math.ceil(H / 170) + 2
  return (
    <g pointerEvents="none" opacity="0.32" transform={`rotate(-28 ${W / 2} ${H / 2})`}>
      {Array.from({ length: rows }, (_, i) => (
        <text key={i} x={W / 2} y={i * 170 - 120} textAnchor="middle" fontFamily="'Nunito', sans-serif" fontWeight="900" fontSize="44" fill="#fff" stroke="#555" strokeWidth="1.5" letterSpacing="3">
          {`${text} · ${text}`}
        </text>
      ))}
    </g>
  )
}

export function sizeMm(s: DesignState) {
  const z = SIZES[s.size]
  return { w: z.mmW, h: z.mmH }
}

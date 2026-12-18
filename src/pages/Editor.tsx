import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ShadowboxSVG, { layoutFor, type Tap } from '../components/ShadowboxSVG'
import { ElementIcon, Icon, Shell, Steps } from '../components/ui'
import { ACCENTS, SIZES } from '../../shared/catalog'
import { MATERIAL_LABEL } from '../../shared/elements'
import { readImage } from '../lib/image'
import { priceOf } from '../../shared/price'
import { photoIds, putImage, saveDraft, toast, useDB, useImages } from '../lib/store'
import type { DesignState, PhotoRef, SizeId, SlotKey } from '../../shared/types'
import { tk } from '../../shared/util'

type TabId = 'photos' | 'text' | 'elements' | 'bg' | 'size'
const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'photos', label: 'Photos', icon: 'photo' },
  { id: 'text', label: 'Text', icon: 'text' },
  { id: 'elements', label: 'Elements', icon: 'sparkle' },
  { id: 'bg', label: 'Colours', icon: 'palette' },
  { id: 'size', label: 'Size', icon: 'ruler' },
]
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export function slotNames(round: boolean): Record<SlotKey, string> {
  return round
    ? { top: 'Note corner', plant: 'Desk, left', shelf: 'Desk, right', accent: 'Desk front' }
    : { top: 'Next to the date', shelf: 'Shelf, left', plant: 'Shelf, right', accent: 'Beside the title' }
}

export default function Editor() {
  const { id } = useParams()
  const nav = useNavigate()
  const { designs, drafts, elements, backgrounds, settings } = useDB()
  const design = designs.find((d) => d.id === id)
  const draft = id ? drafts[id] : undefined
  const [state, setState] = useState<DesignState | undefined>(() => draft?.state ?? design?.defaults)
  const [history, setHistory] = useState<DesignState[]>([])
  const lastPush = useRef(0)
  const [tab, setTab] = useState<TabId>('photos')
  const [photoKey, setPhotoKey] = useState<string>('main')
  const [slot, setSlot] = useState<SlotKey>('shelf')
  const [focusText, setFocusText] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const fileOne = useRef<HTMLInputElement>(null)
  const fileMany = useRef<HTMLInputElement>(null)
  const photos = useImages(state ? photoIds(state) : [])

  // Autosave the design on this phone.
  useEffect(() => {
    if (!state || !id) return
    const t = setTimeout(() => saveDraft({ designId: id, state, addons: draft?.addons ?? [], updatedAt: '' }), 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const L = useMemo(() => (state ? layoutFor(state) : undefined), [state])
  if (!design || !state || !L) return <Shell><div className="page empty"><p>Design not found.</p><Link to="/c/all" className="btn btn-primary">See designs</Link></div></Shell>

  const keys = ['main', ...L.grid.map((g) => g.key)]
  const filled = keys.filter((k) => state.photos[k]).length
  const price = priceOf(state, settings, elements, draft?.addons)
  const names = slotNames(L.round)

  const change = (fn: (s: DesignState) => DesignState) => {
    setState((prev) => {
      if (!prev) return prev
      const now = Date.now()
      if (now - lastPush.current > 800) setHistory((h) => [...h.slice(-30), prev])
      lastPush.current = now
      return fn(prev)
    })
  }
  const undo = () => {
    const prev = history[history.length - 1]
    if (!prev) return
    setHistory((h) => h.slice(0, -1))
    lastPush.current = 0
    setState(prev)
  }
  const setPhoto = (key: string, ref: PhotoRef | null) => change((s) => ({ ...s, photos: { ...s.photos, [key]: ref } }))

  const pickOne = async (files: File[]) => {
    if (!files[0]) return
    setBusy(true)
    try {
      const data = await readImage(files[0])
      const pid = await putImage(data, 'photo')
      setPhoto(photoKey, { id: pid, zoom: 1, x: 0, y: 0 })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'That photo did not upload. Please try again.')
    } finally { setBusy(false) }
  }
  const pickMany = async (files: File[]) => {
    if (!files.length) return
    setBusy(true)
    try {
      const empty = keys.filter((k) => !state.photos[k])
      const targets = (empty.length ? empty : keys).slice(0, files.length)
      const refs: Record<string, PhotoRef> = {}
      try {
        for (let i = 0; i < targets.length; i++) {
          const data = await readImage(files[i])
          refs[targets[i]] = { id: await putImage(data, 'photo'), zoom: 1, x: 0, y: 0 }
        }
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Some photos did not upload. Please try again.')
      }
      if (Object.keys(refs).length) change((s) => ({ ...s, photos: { ...s.photos, ...refs } }))
    } finally { setBusy(false) }
  }

  const onTap = (t: Tap) => {
    if (t.kind === 'photo') { setTab('photos'); setPhotoKey(t.key) }
    if (t.kind === 'element') { setTab('elements'); setSlot(t.key) }
    if (t.kind === 'text') { setTab('text'); setFocusText(t.key) }
    if (t.kind === 'bg') setTab('bg')
    document.getElementById('editor-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }
  const active =
    tab === 'photos' ? 'photo-' + photoKey : tab === 'elements' ? 'el-' + slot : tab === 'text' && focusText ? 'text-' + focusText : tab === 'bg' ? 'bg' : ''

  const avail = elements.filter((e) => e.available)
  const groups = [...new Set(avail.map((e) => e.group))]
  const sel = state.photos[photoKey]

  return (
    <Shell bare>
      <div className="editor">
        <div className="editor-top">
          <Link to={`/d/${design.id}`} className="icon-btn" aria-label="Back to design"><Icon name="back" /></Link>
          <div className="editor-title">
            <b>{design.name}</b>
            <span>Saved on this phone</span>
          </div>
          <button className="icon-btn" onClick={undo} disabled={!history.length} aria-label="Undo"><Icon name="undo" /></button>
        </div>
        <Steps at={1} />
        <div className="stage">
          <ShadowboxSVG state={state} photoSrc={photos} elements={elements} backgrounds={backgrounds} onTap={onTap} active={active} className="stage-svg" />
          <p className="hint">Tap anything on the frame to change it</p>
        </div>

        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              <Icon name={t.icon} />
              <span>{t.label}</span>
              {t.id === 'photos' && <em className="count">{filled}/{keys.length}</em>}
            </button>
          ))}
        </div>

        <div className="panel" id="editor-panel">
          {tab === 'photos' && (
            <>
              <div className="panel-head">
                <b>{filled} of {keys.length} photos added</b>
                {keys.length > 1 && <button className="btn btn-small" onClick={() => fileMany.current?.click()} disabled={busy}>
                  <Icon name="plus" size={18} /> Add many at once
                </button>}
              </div>
              <div className="photo-slots">
                {keys.map((k, i) => {
                  const r = state.photos[k]
                  return (
                    <button key={k} className={'pslot' + (photoKey === k ? ' on' : '')} onClick={() => setPhotoKey(k)}>
                      {r && photos[r.id] ? <img src={photos[r.id]} alt="" /> : <Icon name="plus" />}
                      <span>{k === 'main' ? 'Main' : i}</span>
                    </button>
                  )
                })}
              </div>
              <div className="adjust">
                <b>{photoKey === 'main' ? (L.round ? 'Main photo' : 'Main photo (we cut out the people)') : `Mini photo ${keys.indexOf(photoKey)}`}</b>
                {sel && photos[sel.id] ? (
                  <>
                    <Cropper src={photos[sel.id]!} aspect={photoKey === 'main' ? L.main.w / L.main.h : L.grid[0].w / L.grid[0].h} value={sel} onChange={(v) => setPhoto(photoKey, v)} />
                    <label className="range">
                      <span>Zoom</span>
                      <input id="photo-zoom" type="range" min="1" max="3" step="0.05" value={sel.zoom} onChange={(e) => setPhoto(photoKey, { ...sel, zoom: +e.target.value })} />
                    </label>
                    <div className="row">
                      <button className="btn btn-ghost" onClick={() => fileOne.current?.click()} disabled={busy}>Change photo</button>
                      <button className="btn btn-ghost danger" onClick={() => setPhoto(photoKey, null)}>Remove</button>
                    </div>
                  </>
                ) : (
                  <button className="btn btn-primary block" onClick={() => fileOne.current?.click()} disabled={busy}>
                    <Icon name="photo" /> {busy ? 'Adding…' : 'Choose from gallery'}
                  </button>
                )}
                {photoKey === 'main' && !L.round && <p className="muted small">Tip: a clear photo where faces are big works best. Our designers remove the background by hand.</p>}
              </div>
              <input ref={fileOne} type="file" accept="image/*" hidden onChange={(e) => { void pickOne(Array.from(e.target.files ?? [])); e.target.value = '' }} />
              <input ref={fileMany} type="file" accept="image/*" multiple hidden onChange={(e) => { void pickMany(Array.from(e.target.files ?? [])); e.target.value = '' }} />
            </>
          )}

          {tab === 'text' && (
            <div className="form">
              <Field id="t-title" label={L.round ? 'Board text' : 'Title on the plaque'} value={state.title} max={26} focus={focusText === 'title'} onChange={(v) => change((s) => ({ ...s, title: v }))} />
              <Field id="t-sub" label="Name or small line" value={state.subtitle} max={34} onChange={(v) => change((s) => ({ ...s, subtitle: v }))} />
              {!L.round && (
                <div className={'field' + (focusText === 'date' ? ' hl' : '')}>
                  <span>Date on the calendar</span>
                  <div className="row">
                    <select id="t-day" value={state.day} onChange={(e) => change((s) => ({ ...s, day: e.target.value }))}>
                      {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((d) => <option key={d}>{d}</option>)}
                    </select>
                    <select id="t-month" value={state.month} onChange={(e) => change((s) => ({ ...s, month: e.target.value }))}>
                      {MONTHS.map((m) => <option key={m}>{m}</option>)}
                    </select>
                  </div>
                </div>
              )}
              <div className={'field' + (focusText === 'books' ? ' hl' : '')}>
                <span>Names on the mini books</span>
                <div className="row3">
                  {state.books.map((b, i) => (
                    <input key={i} id={'t-book' + i} value={b} maxLength={12} aria-label={`Book ${i + 1}`} onChange={(e) => change((s) => {
                      const books = [...s.books] as DesignState['books']
                      books[i] = e.target.value
                      return { ...s, books }
                    })} />
                  ))}
                </div>
              </div>
              <Field id="t-note" label={L.round ? 'Your wish on the card' : 'Note on the shelf'} value={state.note} max={60} multiline focus={focusText === 'note'} onChange={(v) => change((s) => ({ ...s, note: v }))} />
            </div>
          )}

          {tab === 'elements' && (
            <>
              <div className="chips-scroll tight">
                {(Object.keys(names) as SlotKey[]).map((k) => (
                  <button key={k} className={'chip' + (slot === k ? ' on' : '')} onClick={() => setSlot(k)}>
                    <ElementIcon id={state.elements[k]} el={elements.find((e) => e.id === state.elements[k])} size={22} /> {names[k]}
                  </button>
                ))}
              </div>
              {groups.map((g) => (
                <div key={g}>
                  <h3 className="h3">{g}</h3>
                  <div className="el-grid">
                    {avail.filter((e) => e.group === g).map((e) => (
                      <button key={e.id} className={'el' + (state.elements[slot] === e.id ? ' on' : '')} onClick={() => change((s) => ({ ...s, elements: { ...s.elements, [slot]: e.id } }))} title={MATERIAL_LABEL[e.material]}>
                        <ElementIcon id={e.id} el={e} size={46} />
                        <span>{e.name}</span>
                        {e.price > 0 && <em>+{tk(e.price)}</em>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <p className="muted small">Items marked with a price are premium 3D printed pieces.</p>
            </>
          )}

          {tab === 'bg' && (
            <>
              <h3 className="h3">Background</h3>
              <div className="sw-grid">
                {backgrounds.map((b) => (
                  <button key={b.id} className={'sw' + (state.bg === b.id ? ' on' : '')} onClick={() => change((s) => ({ ...s, bg: b.id }))}>
                    <span className="sw-chip" style={b.kind === 'image' && b.src ? { backgroundImage: `url(${b.src})` } : { background: b.color }}>
                      {b.kind === 'pattern' && <PatternChip id={b.id} />}
                    </span>
                    <span>{b.name}</span>
                  </button>
                ))}
              </div>
              <h3 className="h3">Title colour</h3>
              <div className="row wrap">
                {ACCENTS.map((c) => (
                  <button key={c} className={'dot' + (state.accent === c ? ' on' : '')} style={{ background: c }} aria-label={`Colour ${c}`} onClick={() => change((s) => ({ ...s, accent: c }))} />
                ))}
              </div>
            </>
          )}

          {tab === 'size' && (
            <div className="size-list">
              {(Object.keys(SIZES) as SizeId[]).map((k) => (
                <button key={k} className={'size-opt' + (state.size === k ? ' on' : '')} onClick={() => change((s) => ({ ...s, size: k }))}>
                  <div className={'size-shape ' + k} />
                  <div>
                    <b>{SIZES[k].label}</b>
                    <span className="muted">{SIZES[k].dims} · {k === 'round' ? '1 photo + wish' : `${SIZES[k].grid + 1} photos`}</span>
                  </div>
                  <b className="price">{tk(settings.sizePrices[k])}</b>
                </button>
              ))}
              <p className="muted small">Need a bigger size? Message us on WhatsApp for a quote.</p>
            </div>
          )}
        </div>

        <div className="sticky-cta">
          <div className="cta-price">
            <span className="muted small">Total</span>
            <b>{tk(price.total)}</b>
          </div>
          <button className="btn btn-primary grow" onClick={() => { if (id) saveDraft({ designId: id, state, addons: draft?.addons ?? [], updatedAt: '' }); nav(`/review/${design.id}`) }}>
            Done, review
          </button>
        </div>
      </div>
    </Shell>
  )
}

function Field({ id, label, value, onChange, max, multiline, focus }: { id: string; label: string; value: string; onChange: (v: string) => void; max: number; multiline?: boolean; focus?: boolean }) {
  return (
    <label className={'field' + (focus ? ' hl' : '')}>
      <span>{label} <em>{value.length}/{max}</em></span>
      {multiline ? (
        <textarea id={id} value={value} maxLength={max} rows={2} autoFocus={focus} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} value={value} maxLength={max} autoFocus={focus} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  )
}

/** Drag the photo to move it inside its spot. */
function Cropper({ src, aspect, value, onChange }: { src: string; aspect: number; value: PhotoRef; onChange: (v: PhotoRef) => void }) {
  const drag = useRef<{ x: number; y: number; v: PhotoRef } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const down = (e: RPE) => { drag.current = { x: e.clientX, y: e.clientY, v: value }; (e.target as Element).setPointerCapture(e.pointerId) }
  const move = (e: RPE) => {
    if (!drag.current || !box.current) return
    const r = box.current.getBoundingClientRect()
    const z = Math.max(1.0001, value.zoom)
    const k = 2 / ((z - 1) || 0.25)
    const nx = Math.max(-1, Math.min(1, drag.current.v.x - ((e.clientX - drag.current.x) / r.width) * k))
    const ny = Math.max(-1, Math.min(1, drag.current.v.y - ((e.clientY - drag.current.y) / r.height) * k))
    onChange({ ...value, x: nx, y: ny })
  }
  const w = 100 * value.zoom, h = (100 / aspect) * value.zoom
  const bh = 100 / aspect
  return (
    <div ref={box} className="cropper" style={{ aspectRatio: String(aspect) }} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)}>
      <svg viewBox={`0 0 100 ${bh}`} width="100%" height="100%" preserveAspectRatio="none">
        <image href={src} x={-(w - 100) / 2 - (value.x * (w - 100)) / 2} y={-(h - bh) / 2 - (value.y * (h - bh)) / 2} width={w} height={h} preserveAspectRatio="xMidYMid slice" />
      </svg>
      {value.zoom > 1.01 ? <span className="cropper-hint">Drag to move</span> : <span className="cropper-hint">Zoom in to move the photo</span>}
    </div>
  )
}

function PatternChip({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true">
      {id === 'wood' && <path d="M10 0V40M22 0V40M34 0V40" stroke="#6e4528" strokeWidth="2" />}
      {id === 'hearts' && <path d="M14 16c-4-3-7 0-4 3l4 4 4-4c3-3 0-6-4-3zM28 28c-3-2-5 0-3 2l3 3 3-3c2-2 0-4-3-2z" fill="#f29bb2" />}
      {id === 'dots' && <g fill="#f4b6c6"><circle cx="10" cy="10" r="4" /><circle cx="30" cy="30" r="4" /></g>}
      {id === 'stars' && <g fill="#f6c431"><circle cx="10" cy="12" r="2" /><circle cx="28" cy="26" r="3" /></g>}
      {id === 'grid' && <path d="M0 13H40M0 26H40M13 0V40M26 0V40" stroke="#c9d6c2" />}
      {id === 'chalk' && <path d="M6 14q10-4 20 0" stroke="#5d7d6c" fill="none" />}
    </svg>
  )
}

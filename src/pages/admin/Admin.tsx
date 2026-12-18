import { useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import ShadowboxSVG from '../../components/ShadowboxSVG'
import { ElementIcon, Icon } from '../../components/ui'
import { ACCENTS, ALL_CATEGORIES, BACKGROUNDS, SIZES } from '../../data/catalog'
import { MATERIAL_LABEL } from '../../data/elements'
import { readImage } from '../../lib/image'
import { saveFile } from '../../lib/save'
import { deleteDesign, photoIds, putImage, resetAll, saveBackground, saveDesign, saveElement, saveOrder, saveSettings, setStatus, useDB, useImages } from '../../lib/store'
import type { Design, ElementDef, Material, Order, OrderStatus, SizeId, SlotKey } from '../../lib/types'
import { fmtDate, fmtDateTime, tk, todayStr, uid, waLink } from '../../lib/util'
import { STATUS_STEPS } from '../Order'
import { slotNames } from '../Editor'

// Prototype gate only. The live site uses real staff accounts with roles.
const PIN = '2580'

export function AdminShell({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState(() => { try { return sessionStorage.getItem('sb-admin') === '1' } catch { return false } })
  const [pin, setPin] = useState('')
  if (!ok)
    return (
      <div className="admin-login">
        <form onSubmit={(e) => { e.preventDefault(); if (pin === PIN) { try { sessionStorage.setItem('sb-admin', '1') } catch { /* ignore */ } setOk(true) } }}>
          <b className="brand-main">Shadowbox</b>
          <span className="muted">Team login</span>
          <input id="admin-pin" type="password" inputMode="numeric" placeholder="PIN" value={pin} onChange={(e) => setPin(e.target.value)} autoFocus />
          <button className="btn btn-primary block" type="submit">Enter</button>
          <span className="muted small">Preview PIN: {PIN}</span>
          <Link to="/" className="link">Back to the shop</Link>
        </form>
      </div>
    )
  return (
    <div className="admin">
      <aside className="admin-nav">
        <Link to="/admin" className="brand"><span className="brand-main">Shadowbox</span><span className="brand-sub">Admin</span></Link>
        <NavLink to="/admin" end><Icon name="box" /> Orders</NavLink>
        <NavLink to="/admin/designs"><Icon name="grid" /> Designs</NavLink>
        <NavLink to="/admin/elements"><Icon name="sparkle" /> Elements</NavLink>
        <NavLink to="/admin/settings"><Icon name="ruler" /> Settings</NavLink>
        <Link to="/" className="muted small">View shop ›</Link>
      </aside>
      <div className="admin-main">{children}</div>
    </div>
  )
}

const COLS: { id: OrderStatus; label: string }[] = [
  { id: 'paid', label: 'New & paid' },
  { id: 'printing', label: 'Printing' },
  { id: 'crafting', label: 'Crafting' },
  { id: 'photo-sent', label: 'Photo sent' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'delivered', label: 'Delivered' },
]

export function AdminOrders() {
  const { orders, elements, settings } = useDB()
  const [q, setQ] = useState('')
  const list = orders.filter((o) => !q || `${o.id} ${o.customer.phone} ${o.customer.name}`.toLowerCase().includes(q.toLowerCase()))
  const today = todayStr()
  const todays = orders.filter((o) => o.createdAt.slice(0, 10) === today)
  const open = orders.filter((o) => !['delivered', 'shipped'].includes(o.status))
  const photos = useImages(list.flatMap((o) => photoIds(o.state)))
  const revenue = todays.reduce((a, o) => a + o.total, 0)
  return (
    <AdminShell>
      <div className="admin-head">
        <h1 className="h1">Orders</h1>
        <label className="search"><Icon name="search" /><input id="admin-search" placeholder="Order no, phone or name" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <div className="kpis">
        <div><span>Orders today</span><b>{todays.length}</b></div>
        <div><span>Sales today</span><b>{tk(revenue)}</b></div>
        <div><span>In the workshop</span><b>{open.length}</b></div>
        <div className={open.length > settings.dailyCapacity * settings.craftDays ? 'hot' : ''}><span>Capacity per day</span><b>{settings.dailyCapacity}</b></div>
      </div>
      {!orders.length && <p className="muted">No orders yet. Place a test order from the shop and it will appear here.</p>}
      <div className="board">
        {COLS.map((c) => {
          const items = list.filter((o) => o.status === c.id)
          return (
            <section key={c.id} className="col">
              <h2>{c.label} <em>{items.length}</em></h2>
              {items.map((o) => (
                <Link key={o.id} to={`/admin/order/${o.id}`} className="ocard">
                  <div className="thumb"><ShadowboxSVG state={o.state} photoSrc={photos} elements={elements} /></div>
                  <div>
                    <b>{o.id}</b>
                    <span>{o.customer.name}</span>
                    <span className="muted small">{o.designName} · {SIZES[o.state.size].short}</span>
                    <span className="muted small">{fmtDate(o.createdAt)} · {tk(o.total)}</span>
                    {o.feedback?.kind === 'change' && <span className="badge s-new">Change asked</span>}
                    {o.feedback?.kind === 'love' && <span className="badge s-delivered">Customer approved</span>}
                  </div>
                </Link>
              ))}
            </section>
          )
        })}
      </div>
    </AdminShell>
  )
}

export function AdminOrder() {
  const { oid } = useParams()
  const { orders, elements, backgrounds, designs } = useDB()
  const o = orders.find((x) => x.id === oid)
  const photos = useImages(o ? [...photoIds(o.state), ...o.craftPhotos] : [])
  const [busy, setBusy] = useState('')
  const [ship, setShip] = useState({ courier: 'Steadfast', tracking: '' })
  if (!o) return <AdminShell><p>Order not found. <Link to="/admin">Back</Link></p></AdminShell>
  const ctx = { photoSrc: photos, elements, backgrounds }
  const idx = STATUS_STEPS.findIndex((s) => s.id === o.status)
  const next = STATUS_STEPS[idx + 1]
  const doPack = async () => {
    setBusy('pack')
    try { const { printPack } = await import('../../lib/export'); await saveFile(`${o.id}-print-pack.pdf`, await printPack(o, ctx)) } finally { setBusy('') }
  }
  const doProof = async () => {
    setBusy('proof')
    try { const { proofPdf } = await import('../../lib/export'); await saveFile(`${o.id}-proof.pdf`, await proofPdf(o.state, ctx, { designName: o.designName, total: o.total, ref: o.id, addons: o.addons })) } finally { setBusy('') }
  }
  const upload = async (files: File[]) => {
    if (!files.length) return
    setBusy('upload')
    try {
      const ids: string[] = []
      for (const f of files) ids.push(await putImage(await readImage(f, 1400), 'craft'))
      const nextO: Order = { ...o, craftPhotos: [...o.craftPhotos, ...ids], feedback: undefined }
      if (o.status !== 'photo-sent') setStatus(nextO, 'photo-sent')
      else saveOrder(nextO)
    } finally { setBusy('') }
  }
  const first = o.customer.name.split(' ')[0]
  const waMsg = `Hi ${first}! Your Shadowbox (${o.id}) is ready. Here is a photo of your finished box. Please check it on your order page and reply "OK" to ship it, or tell us any small change.`
  const design = designs.find((d) => d.id === o.designId)
  return (
    <AdminShell>
      <Link to="/admin" className="link">‹ All orders</Link>
      <div className="admin-head">
        <h1 className="h1">{o.id} · {o.customer.name}</h1>
        <span className={'badge s-' + o.status}>{STATUS_STEPS[idx]?.label}</span>
      </div>
      <div className="admin-grid">
        <div className="card">
          <ShadowboxSVG state={o.state} photoSrc={photos} elements={elements} backgrounds={backgrounds} />
          <div className="row wrap">
            <button className="btn btn-primary" onClick={doPack} disabled={!!busy}><Icon name="download" size={18} /> {busy === 'pack' ? 'Building…' : 'Print pack (PDF)'}</button>
            <button className="btn btn-ghost" onClick={doProof} disabled={!!busy}>{busy === 'proof' ? 'Building…' : 'Approved proof'}</button>
          </div>
          <p className="muted small">Print pack: full artwork at real size with crop marks, a photo cut sheet, and the workshop pick list.</p>
        </div>
        <div className="stack-gap">
          <div className="card">
            <h2 className="h2">Next step</h2>
            {next ? (
              next.id === 'photo-sent' ? (
                <label className="btn btn-primary block">
                  <Icon name="camera" size={18} /> {busy === 'upload' ? 'Uploading…' : 'Upload crafting photos'}
                  <input type="file" accept="image/*" multiple hidden onChange={(e) => { void upload(Array.from(e.target.files ?? [])); e.target.value = '' }} />
                </label>
              ) : next.id === 'shipped' ? (
                <div className="form">
                  <div className="row">
                    <select id="ship-courier" value={ship.courier} onChange={(e) => setShip({ ...ship, courier: e.target.value })}>
                      {['Steadfast', 'Pathao', 'RedX', 'Sundarban'].map((c) => <option key={c}>{c}</option>)}
                    </select>
                    <input id="ship-tracking" placeholder="Tracking no" value={ship.tracking} onChange={(e) => setShip({ ...ship, tracking: e.target.value })} />
                  </div>
                  <button className="btn btn-primary block" onClick={() => setStatus(o, 'shipped', ship)} disabled={!ship.tracking}>Mark as shipped</button>
                </div>
              ) : (
                <button className="btn btn-primary block" onClick={() => setStatus(o, next.id)}>Move to: {next.label}</button>
              )
            ) : <p className="muted">Delivered. Nothing left to do.</p>}
            {o.craftPhotos.length > 0 && (
              <>
                <div className="craft-photos">{o.craftPhotos.map((c) => photos[c] && <img key={c} src={photos[c]} alt="Crafting photo" />)}</div>
                {o.customer.whatsapp ? (
                  <a className="btn btn-ghost block" href={waLink(o.customer.phone, waMsg)} target="_blank" rel="noreferrer"><Icon name="chat" size={18} /> Send photo message on WhatsApp</a>
                ) : <p className="muted small">Customer chose no WhatsApp: send by SMS.</p>}
                <p className="muted small">The live site sends this automatically through the WhatsApp Business API once your number is connected.</p>
                {o.status === 'photo-sent' && (
                  <label className="btn btn-ghost block">Add more photos<input type="file" accept="image/*" multiple hidden onChange={(e) => { void upload(Array.from(e.target.files ?? [])); e.target.value = '' }} /></label>
                )}
              </>
            )}
            {o.feedback && (
              <p className={o.feedback.kind === 'love' ? 'ok-note' : 'err'}>
                {o.feedback.kind === 'love' ? 'Customer loved it and approved shipping.' : `Customer asked for a change: “${o.feedback.note}”`}
              </p>
            )}
          </div>
          <div className="card">
            <h2 className="h2">Customer</h2>
            <dl className="dl">
              <dt>Phone</dt><dd>+{o.customer.phone}{o.customer.whatsapp ? ' (WhatsApp)' : ''}</dd>
              <dt>Address</dt><dd>{o.customer.address}, {o.customer.district}</dd>
              {o.customer.recipient && <><dt>Receiver</dt><dd>{o.customer.recipient}</dd></>}
              {o.customer.occasionDate && <><dt>Special day</dt><dd>{fmtDate(o.customer.occasionDate)}</dd></>}
              {o.customer.giftNote && <><dt>Gift card</dt><dd>{o.customer.giftNote}</dd></>}
              <dt>Payment</dt><dd>{o.payment.method}: paid {tk(o.payment.paid)}{o.payment.due ? `, collect ${tk(o.payment.due)}` : ''}</dd>
              <dt>Add-ons</dt><dd>{o.addons.join(', ') || 'None'}</dd>
              <dt>Design</dt><dd>{design?.name ?? o.designName} · {SIZES[o.state.size].label}</dd>
            </dl>
          </div>
          <div className="card">
            <h2 className="h2">History</h2>
            <ul className="hist">{o.history.map((h, i) => <li key={i}><b>{STATUS_STEPS.find((s) => s.id === h.status)?.label}</b> <span className="muted small">{fmtDateTime(h.at)}</span></li>)}</ul>
          </div>
        </div>
      </div>
    </AdminShell>
  )
}

export function AdminDesigns() {
  const { designs, elements } = useDB()
  const nav = useNavigate()
  const duplicate = (d: Design) => {
    const copy: Design = { ...d, id: uid('d-'), name: d.name + ' (copy)', status: 'draft', photos: [], made: 0, isNew: true }
    saveDesign(copy)
    nav('/admin/designs/' + copy.id)
  }
  return (
    <AdminShell>
      <div className="admin-head">
        <h1 className="h1">Designs</h1>
        <span className="muted">{designs.filter((d) => d.status === 'published').length} live · {designs.filter((d) => d.status === 'draft').length} draft</span>
      </div>
      <p className="muted">Start a new design by duplicating the closest one, then change its text, elements, colours and photos. Drafts stay hidden until you publish.</p>
      <div className="admin-designs">
        {designs.map((d) => (
          <div key={d.id} className="adcard">
            <div className="thumb">{d.photos[0] ? <img src={d.photos[0]} alt="" /> : <ShadowboxSVG state={d.defaults} elements={elements} />}</div>
            <div className="adcard-body">
              <b>{d.name}</b>
              <span className="muted small">{d.categories.map((c) => ALL_CATEGORIES.find((x) => x.id === c)?.name ?? c).join(', ')}</span>
              <span className={'badge ' + (d.status === 'published' ? 's-delivered' : 's-new')}>
                {d.status === 'published' ? (d.publishAt && d.publishAt > todayStr() ? `Goes live ${fmtDate(d.publishAt)}` : 'Live') : 'Draft'}
              </span>
              <div className="row wrap">
                <Link className="btn btn-small" to={`/admin/designs/${d.id}`}>Edit</Link>
                <button className="btn btn-small btn-ghost" onClick={() => duplicate(d)}>Duplicate</button>
                <button className="btn btn-small btn-ghost" onClick={() => saveDesign({ ...d, status: d.status === 'published' ? 'draft' : 'published' })}>
                  {d.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </AdminShell>
  )
}

export function AdminDesignEdit() {
  const { id } = useParams()
  const nav = useNavigate()
  const { designs, elements, backgrounds } = useDB()
  const d = designs.find((x) => x.id === id)
  if (!d) return <AdminShell><p>Design not found.</p></AdminShell>
  const s = d.defaults
  const upd = (p: Partial<Design>) => saveDesign({ ...d, ...p })
  const upS = (p: Partial<typeof s>) => upd({ defaults: { ...s, ...p } })
  const names = slotNames(s.size === 'round')
  const addPhotos = async (files: File[]) => {
    if (!files.length) return
    const add: string[] = []
    for (const f of files) add.push(await readImage(f, 900))
    upd({ photos: [...d.photos, ...add] })
  }
  return (
    <AdminShell>
      <Link to="/admin/designs" className="link">‹ All designs</Link>
      <div className="admin-head"><h1 className="h1">{d.name}</h1><span className={'badge ' + (d.status === 'published' ? 's-delivered' : 's-new')}>{d.status === 'published' ? 'Live' : 'Draft'}</span></div>
      <div className="admin-grid">
        <div className="card sticky">
          <ShadowboxSVG state={s} elements={elements} backgrounds={backgrounds} />
          <p className="muted small">Customers see this with sample photos, then replace them with their own.</p>
        </div>
        <div className="form card">
          <h2 className="h2">Shop listing</h2>
          <label className="field"><span>Name</span><input id="ad-name" value={d.name} onChange={(e) => upd({ name: e.target.value })} /></label>
          <label className="field"><span>Short line</span><input id="ad-tag" value={d.tagline} onChange={(e) => upd({ tagline: e.target.value })} /></label>
          <div className="field"><span>Categories</span>
            <div className="row wrap">
              {ALL_CATEGORIES.map((c) => (
                <button key={c.id} className={'chip' + (d.categories.includes(c.id) ? ' on' : '')} onClick={() => upd({ categories: d.categories.includes(c.id) ? d.categories.filter((x) => x !== c.id) : [...d.categories, c.id] })}>{c.name}</button>
              ))}
            </div>
          </div>
          <div className="field"><span>Real crafted photos (shown in the shop)</span>
            <div className="row wrap">
              {d.photos.map((p, i) => (
                <div key={i} className="mini-photo"><img src={p} alt="" /><button aria-label="Remove photo" onClick={() => upd({ photos: d.photos.filter((_, j) => j !== i) })}>×</button></div>
              ))}
              <label className="mini-photo add"><Icon name="plus" /><input type="file" accept="image/*" multiple hidden onChange={(e) => { void addPhotos(Array.from(e.target.files ?? [])); e.target.value = '' }} /></label>
            </div>
          </div>
          <div className="row">
            <label className="field grow"><span>Status</span>
              <select id="ad-status" value={d.status} onChange={(e) => upd({ status: e.target.value as Design['status'] })}><option value="draft">Draft (hidden)</option><option value="published">Published</option></select>
            </label>
            <label className="field grow"><span>Show from date (optional)</span><input id="ad-from" type="date" value={d.publishAt ?? ''} onChange={(e) => upd({ publishAt: e.target.value || undefined })} /></label>
          </div>

          <h2 className="h2">Starting design</h2>
          <label className="field"><span>Product and size</span>
            <select id="ad-size" value={s.size} onChange={(e) => { const size = e.target.value as SizeId; upd({ product: size === 'round' ? 'round' : 'capsule', defaults: { ...s, size } }) }}>
              {(Object.keys(SIZES) as SizeId[]).map((k) => <option key={k} value={k}>{SIZES[k].label}</option>)}
            </select>
          </label>
          <label className="field"><span>Title</span><input id="ad-title" value={s.title} onChange={(e) => upS({ title: e.target.value })} /></label>
          <label className="field"><span>Small line</span><input id="ad-sub" value={s.subtitle} onChange={(e) => upS({ subtitle: e.target.value })} /></label>
          <label className="field"><span>Note</span><input id="ad-note" value={s.note} onChange={(e) => upS({ note: e.target.value })} /></label>
          <div className="field"><span>Book names</span><div className="row3">{s.books.map((b, i) => <input key={i} id={'ad-book' + i} value={b} onChange={(e) => { const books = [...s.books] as typeof s.books; books[i] = e.target.value; upS({ books }) }} />)}</div></div>
          <div className="row">
            <label className="field grow"><span>Background</span>
              <select id="ad-bg" value={s.bg} onChange={(e) => upS({ bg: e.target.value })}>{backgrounds.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
            </label>
            <div className="field grow"><span>Title colour</span><div className="row wrap">{ACCENTS.map((c) => <button key={c} className={'dot' + (s.accent === c ? ' on' : '')} style={{ background: c }} aria-label={c} onClick={() => upS({ accent: c })} />)}</div></div>
          </div>
          {(Object.keys(names) as SlotKey[]).map((k) => (
            <label key={k} className="field"><span>Element: {names[k]}</span>
              <select id={'ad-el-' + k} value={s.elements[k]} onChange={(e) => upS({ elements: { ...s.elements, [k]: e.target.value } })}>
                {elements.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </label>
          ))}
          <div className="row">
            <button className="btn btn-ghost danger" onClick={() => { deleteDesign(d.id); nav('/admin/designs') }}>Delete design</button>
            <Link className="btn btn-primary grow" to={`/d/${d.id}`}>See it in the shop</Link>
          </div>
        </div>
      </div>
    </AdminShell>
  )
}

export function AdminElements() {
  const { elements, backgrounds } = useDB()
  const [f, setF] = useState<{ name: string; group: string; material: Material; price: number; src: string }>({ name: '', group: 'Decor', material: 'pvc', price: 0, src: '' })
  const [bg, setBg] = useState({ name: '', color: '#f6d3dc', src: '' })
  const groups = [...new Set(elements.map((e) => e.group))]
  const add = () => {
    const el: ElementDef = { id: uid('el-'), name: f.name, group: f.group, material: f.material, price: f.price, available: true, src: f.src }
    saveElement(el)
    setF({ ...f, name: '', src: '' })
  }
  return (
    <AdminShell>
      <div className="admin-head"><h1 className="h1">Elements and backgrounds</h1></div>
      <div className="admin-grid">
        <div className="card form">
          <h2 className="h2">Upload a new element</h2>
          <p className="muted small">Use a PNG with a transparent background, photographed or exported from Canva.</p>
          <label className="mini-photo add big">
            {f.src ? <img src={f.src} alt="" /> : <Icon name="plus" />}
            <input type="file" accept="image/png,image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; if (file) setF({ ...f, src: await readImage(file, 600, true) }) }} />
          </label>
          <label className="field"><span>Name</span><input id="el-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <div className="row">
            <label className="field grow"><span>Group</span><input id="el-group" list="el-groups" value={f.group} onChange={(e) => setF({ ...f, group: e.target.value })} /><datalist id="el-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist></label>
            <label className="field grow"><span>Material</span>
              <select id="el-mat" value={f.material} onChange={(e) => setF({ ...f, material: e.target.value as Material })}>{Object.entries(MATERIAL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
          </div>
          <label className="field"><span>Extra price for customer (0 = included)</span><input id="el-price" type="number" min={0} step={10} value={f.price} onChange={(e) => setF({ ...f, price: +e.target.value })} /></label>
          <button className="btn btn-primary block" disabled={!f.name || !f.src} onClick={add}>Add element</button>

          <h2 className="h2">Add a background</h2>
          <label className="field"><span>Name</span><input id="bg-name" value={bg.name} onChange={(e) => setBg({ ...bg, name: e.target.value })} /></label>
          <div className="row">
            <label className="field"><span>Colour</span><input id="bg-color" type="color" value={bg.color} onChange={(e) => setBg({ ...bg, color: e.target.value })} /></label>
            <label className="field grow"><span>Or pattern image</span><input type="file" accept="image/*" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setBg({ ...bg, src: await readImage(file, 1400) }) }} /></label>
          </div>
          <button className="btn btn-ghost block" disabled={!bg.name} onClick={() => { saveBackground({ id: uid('bg-'), name: bg.name, kind: bg.src ? 'image' : 'color', color: bg.color, src: bg.src || undefined }); setBg({ name: '', color: '#f6d3dc', src: '' }) }}>Add background</button>
          <p className="muted small">{backgrounds.length} backgrounds · {BACKGROUNDS.length} built in</p>
        </div>
        <div className="card">
          <h2 className="h2">Library ({elements.length})</h2>
          <table className="tbl stack">
            <thead><tr><th>Element</th><th>Material</th><th>Price</th><th>In stock</th></tr></thead>
            <tbody>
              {elements.map((e) => (
                <tr key={e.id}>
                  <td><span className="row"><ElementIcon id={e.id} el={e} size={34} /> {e.name}</span></td>
                  <td>{MATERIAL_LABEL[e.material]}</td>
                  <td><input className="num" type="number" min={0} step={10} aria-label={`${e.name} price`} value={e.price} onChange={(x) => saveElement({ ...e, price: +x.target.value })} /></td>
                  <td><input type="checkbox" aria-label={`${e.name} available`} checked={e.available} onChange={(x) => saveElement({ ...e, available: x.target.checked })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  )
}

export function AdminSettings() {
  const { settings } = useDB()
  const s = settings
  return (
    <AdminShell>
      <div className="admin-head"><h1 className="h1">Settings</h1></div>
      <div className="admin-grid">
        <div className="card form">
          <h2 className="h2">Prices</h2>
          {(Object.keys(SIZES) as SizeId[]).map((k) => (
            <label key={k} className="field"><span>{SIZES[k].label}</span><input id={'price-' + k} type="number" step={10} value={s.sizePrices[k]} onChange={(e) => saveSettings({ ...s, sizePrices: { ...s.sizePrices, [k]: +e.target.value } })} /></label>
          ))}
          <h2 className="h2">Add-ons</h2>
          {s.addons.map((a, i) => (
            <label key={a.id} className="field"><span>{a.name}</span><input id={'addon-price-' + a.id} type="number" step={10} value={a.price} onChange={(e) => { const addons = [...s.addons]; addons[i] = { ...a, price: +e.target.value }; saveSettings({ ...s, addons }) }} /></label>
          ))}
        </div>
        <div className="card form">
          <h2 className="h2">Workshop and messages</h2>
          <label className="field"><span>WhatsApp business number (with 880)</span><input id="set-wa" value={s.whatsapp} onChange={(e) => saveSettings({ ...s, whatsapp: e.target.value.replace(/\D/g, '') })} /></label>
          <label className="field"><span>Boxes you can finish per day</span><input id="set-cap" type="number" min={1} value={s.dailyCapacity} onChange={(e) => saveSettings({ ...s, dailyCapacity: +e.target.value })} /></label>
          <label className="field"><span>Days to craft one order</span><input id="set-days" type="number" min={1} value={s.craftDays} onChange={(e) => saveSettings({ ...s, craftDays: +e.target.value })} /></label>
          <label className="field"><span>Advance for cash on delivery</span><input id="set-adv" type="number" step={50} value={s.advance} onChange={(e) => saveSettings({ ...s, advance: +e.target.value })} /></label>
          <h2 className="h2">Preview data</h2>
          <p className="muted small">Everything in this preview is saved only in this browser. Reset clears test orders, drafts and uploads.</p>
          <button className="btn btn-ghost danger block" onClick={() => void resetAll()}>Reset preview data</button>
        </div>
      </div>
    </AdminShell>
  )
}

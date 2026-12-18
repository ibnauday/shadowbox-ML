import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import ShadowboxSVG from '../../components/ShadowboxSVG'
import { ElementIcon, Icon } from '../../components/ui'
import { ACCENTS, ALL_CATEGORIES, BACKGROUNDS, SIZES } from '../../../shared/catalog'
import { MATERIAL_LABEL } from '../../../shared/elements'
import { messageFor, paymentRejectedMessage } from '../../../shared/messages'
import { readImage } from '../../lib/image'
import { saveFile } from '../../lib/save'
import {
  addCraftPhotos, addStaff, deleteDesign, fileUrl, listStaff, loadAdminOrder, loadAdminOrders, loadMessages, login, logMessage, logout,
  photoIds, putImage, reviewPayment, runCleanupNow, saveBackground, saveDesign, saveElement, saveSettings, setStatus, toast, updateStaff, useDB, useImages,
} from '../../lib/store'
import type { Design, ElementDef, Material, MessageLog, Order, OrderStatus, SizeId, SlotKey, Staff, StaffRole } from '../../../shared/types'
import { fmtDate, fmtDateTime, tk, todayStr, uid, waLink } from '../../../shared/util'
import { STATUS_STEPS, statusLabel } from '../Order'
import { slotNames } from '../Editor'

const ROLE_LABEL: Record<StaffRole, string> = {
  owner: 'Owner: everything, payments, settings, team',
  designer: 'Designer: designs, elements, print files',
  crafter: 'Crafter: printing, crafting, photos',
  delivery: 'Delivery: shipping and delivered',
}
const can = (s: Staff | null, ...roles: StaffRole[]) => !!s && (s.role === 'owner' || roles.includes(s.role))
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')

export function AdminShell({ children }: { children: ReactNode }) {
  const { staff, ready } = useDB()
  const [f, setF] = useState({ username: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (!ready) return null
  if (!staff)
    return (
      <div className="admin-login">
        <form onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          try { await login(f.username, f.password); setErr('') } catch (x) { setErr(errText(x)) } finally { setBusy(false) }
        }}>
          <b className="brand-main">Shadowbox</b>
          <span className="muted">Team login</span>
          <input id="admin-user" autoComplete="username" placeholder="Username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} autoFocus />
          <input id="admin-pass" type="password" autoComplete="current-password" placeholder="Password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn btn-primary block" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Log in'}</button>
          <Link to="/" className="link">Back to the shop</Link>
        </form>
      </div>
    )
  return (
    <div className="admin">
      <aside className="admin-nav">
        <Link to="/admin" className="brand"><span className="brand-main">Shadowbox</span><span className="brand-sub">Admin</span></Link>
        <NavLink to="/admin" end><Icon name="box" /> Orders</NavLink>
        {can(staff, 'designer') && <NavLink to="/admin/designs"><Icon name="grid" /> Designs</NavLink>}
        {can(staff, 'designer') && <NavLink to="/admin/elements"><Icon name="sparkle" /> Elements</NavLink>}
        {can(staff) && <NavLink to="/admin/settings"><Icon name="ruler" /> Settings</NavLink>}
        {can(staff) && <NavLink to="/admin/team"><Icon name="users" /> Team</NavLink>}
        <button className="linkish" onClick={() => void logout()}><Icon name="logout" /> Log out {staff.name}</button>
      </aside>
      <div className="admin-main">{children}</div>
    </div>
  )
}

const COLS: { id: OrderStatus; label: string }[] = [
  { id: 'new', label: 'Payment to check' },
  { id: 'paid', label: 'Confirmed' },
  { id: 'printing', label: 'Printing' },
  { id: 'crafting', label: 'Crafting' },
  { id: 'photo-sent', label: 'Photo sent' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'delivered', label: 'Delivered' },
]

function useAdminOrders() {
  const { staff } = useDB()
  useEffect(() => {
    if (!staff) return
    const load = () => loadAdminOrders().catch((e) => toast(errText(e)))
    void load()
    const t = setInterval(load, 30_000)
    return () => clearInterval(t)
  }, [staff])
}

export function AdminOrders() {
  useAdminOrders()
  const { orders, elements, settings } = useDB()
  const [q, setQ] = useState('')
  const list = orders.filter((o) => !q || `${o.id} ${o.customer.phone} ${o.customer.name} ${o.payment.trxid}`.toLowerCase().includes(q.toLowerCase()))
  const today = todayStr()
  const todays = orders.filter((o) => o.createdAt.slice(0, 10) === today && o.status !== 'cancelled')
  const open = orders.filter((o) => ['paid', 'printing', 'crafting', 'photo-sent'].includes(o.status))
  const toCheck = orders.filter((o) => o.status === 'new' && o.payment.status === 'submitted')
  const photos = useImages(list.filter((o) => !o.photosDeletedAt).flatMap((o) => photoIds(o.state)))
  const revenue = todays.reduce((a, o) => a + o.total, 0)
  return (
    <AdminShell>
      <div className="admin-head">
        <h1 className="h1">Orders</h1>
        <label className="search"><Icon name="search" /><input id="admin-search" placeholder="Order no, phone, name or TrxID" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <div className="kpis">
        <div className={toCheck.length ? 'hot' : ''}><span>Payments to check</span><b>{toCheck.length}</b></div>
        <div><span>Orders today</span><b>{todays.length}</b></div>
        <div><span>Sales today</span><b>{tk(revenue)}</b></div>
        <div className={open.length > settings.dailyCapacity * settings.craftDays ? 'hot' : ''}><span>In the workshop</span><b>{open.length}</b></div>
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
                    {o.status === 'new' && <span className={'badge ' + (o.payment.status === 'rejected' ? 's-new' : 's-paid')}>{o.payment.status === 'rejected' ? 'Waiting for new TrxID' : `${o.payment.method === 'nagad' ? 'Nagad' : 'bKash'} ${tk(o.payment.amount)}`}</span>}
                    {o.feedback?.kind === 'change' && o.status === 'photo-sent' && <span className="badge s-new">Change asked</span>}
                    {o.feedback?.kind === 'love' && o.status === 'photo-sent' && <span className="badge s-delivered">Customer approved</span>}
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

function PaymentCard({ o }: { o: Order }) {
  const { staff } = useDB()
  const [reason, setReason] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [busy, setBusy] = useState(false)
  const p = o.payment
  const name = p.method === 'nagad' ? 'Nagad' : 'bKash'
  const act = async (approve: boolean) => {
    setBusy(true)
    try { await reviewPayment(o, approve, approve ? undefined : reason); setRejecting(false) } catch (e) { toast(errText(e)) } finally { setBusy(false) }
  }
  return (
    <div className="card">
      <h2 className="h2">Payment</h2>
      <dl className="dl">
        <dt>Method</dt><dd>{name}, {p.plan === 'advance' ? 'advance + cash on delivery' : 'full payment'}</dd>
        <dt>Should receive</dt><dd><b>{tk(p.amount)}</b></dd>
        <dt>TrxID</dt><dd><b className="mono">{p.trxid}</b> <button className="btn btn-small btn-ghost" onClick={() => void navigator.clipboard?.writeText(p.trxid)}>Copy</button></dd>
        <dt>Sent from</dt><dd>+{p.sender}</dd>
        <dt>Status</dt><dd>{p.status === 'approved' ? `Approved by ${p.reviewedBy ?? 'team'}` : p.status === 'rejected' ? `Rejected: ${p.note}` : 'Waiting for your check'}</dd>
        {p.status === 'approved' && <><dt>Paid / to collect</dt><dd>{tk(p.paid)} / {tk(p.due)}</dd></>}
      </dl>
      {o.status === 'new' && p.status === 'submitted' && (
        can(staff) ? (
          <>
            <p className="muted small">Open the {name} app or merchant panel, find TrxID <b className="mono">{p.trxid}</b> and check the amount is {tk(p.amount)}.</p>
            {rejecting ? (
              <div className="form">
                <label className="field"><span>Reason the customer will see</span><input id="reject-reason" placeholder="e.g. TrxID not found, or amount short" value={reason} onChange={(e) => setReason(e.target.value)} /></label>
                <div className="row"><button className="btn btn-ghost" onClick={() => setRejecting(false)}>Back</button><button className="btn btn-primary grow danger-bg" disabled={busy} onClick={() => void act(false)}>Reject payment</button></div>
              </div>
            ) : (
              <div className="row">
                <button className="btn btn-ghost" onClick={() => setRejecting(true)}>Not found</button>
                <button className="btn btn-primary grow" disabled={busy} onClick={() => void act(true)}><Icon name="check" size={18} /> Payment received</button>
              </div>
            )}
          </>
        ) : <p className="muted small">The owner checks payments.</p>
      )}
      {o.status === 'new' && p.status === 'rejected' && <p className="muted small">Waiting for the customer to enter the TrxID again. Unconfirmed orders are cancelled after 7 days.</p>}
    </div>
  )
}

function MessagesCard({ o }: { o: Order }) {
  const { connectors, siteUrl } = useDB()
  const [log, setLog] = useState<MessageLog[]>([])
  const suggested = o.status === 'new' && o.payment.status === 'rejected' ? paymentRejectedMessage(o) : messageFor(o, o.status, siteUrl)
  const [body, setBody] = useState(suggested)
  useEffect(() => { void loadMessages(o).then(setLog).catch(() => undefined) }, [o])
  const record = async (channel: 'whatsapp' | 'sms') => {
    try {
      const r = await logMessage(o, channel, body)
      if (r.mode === 'api') toast('Message sent.')
      setLog(await loadMessages(o))
    } catch (e) { toast(errText(e)) }
  }
  const manualWa = connectors.whatsapp === 'manual'
  const manualSms = connectors.sms === 'manual'
  return (
    <div className="card">
      <h2 className="h2">Message the customer</h2>
      <label className="field"><span>Message</span><textarea id="msg-body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></label>
      <div className="row wrap">
        {o.customer.whatsapp && (manualWa
          ? <a className="btn btn-primary grow" href={waLink(o.customer.phone, body)} target="_blank" rel="noreferrer" onClick={() => void record('whatsapp')}><Icon name="chat" size={18} /> WhatsApp</a>
          : <button className="btn btn-primary grow" onClick={() => void record('whatsapp')}><Icon name="chat" size={18} /> Send WhatsApp</button>)}
        {manualSms
          ? <a className="btn btn-ghost grow" href={`sms:+${o.customer.phone}?body=${encodeURIComponent(body)}`} onClick={() => void record('sms')}>SMS</a>
          : <button className="btn btn-ghost grow" onClick={() => void record('sms')}>Send SMS</button>}
        <button className="btn btn-ghost" onClick={() => void navigator.clipboard?.writeText(body).then(() => toast('Copied'))}>Copy</button>
      </div>
      {manualWa && <p className="muted small">Opens WhatsApp with the message ready. For the crafting photo, attach it in WhatsApp before sending.{!o.customer.whatsapp && ' This customer asked for no WhatsApp: use SMS.'}</p>}
      {log.length > 0 && (
        <ul className="hist">{log.map((m) => <li key={m.id}><b>{m.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}</b> <span className="muted small">{fmtDateTime(m.at)} · {m.staff}</span><span className="small">{m.body}</span></li>)}</ul>
      )}
    </div>
  )
}

export function AdminOrder() {
  const { oid = '' } = useParams()
  const { orders, elements, backgrounds, designs, staff } = useDB()
  const o = orders.find((x) => x.id === oid)
  const [loadErr, setLoadErr] = useState('')
  useEffect(() => { if (staff) loadAdminOrder(oid).catch((e) => setLoadErr(errText(e))) }, [oid, staff])
  const photos = useImages(o && !o.photosDeletedAt ? [...photoIds(o.state), ...o.craftPhotos] : [])
  const [busy, setBusy] = useState('')
  const [ship, setShip] = useState({ courier: 'Steadfast', tracking: '' })
  if (!o) return <AdminShell><p>{loadErr || 'Loading…'} <Link to="/admin">Back</Link></p></AdminShell>
  const ctx = { photoSrc: photos, elements, backgrounds }
  const idx = STATUS_STEPS.findIndex((s) => s.id === o.status)
  const next = o.status === 'new' ? undefined : STATUS_STEPS[idx + 1]
  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key)
    try { await fn() } catch (e) { toast(errText(e)) } finally { setBusy('') }
  }
  const doPack = () => run('pack', async () => { const { printPack } = await import('../../lib/export'); await saveFile(`${o.id}-print-pack.pdf`, await printPack(o, ctx)) })
  const doProof = () => run('proof', async () => { const { proofPdf } = await import('../../lib/export'); await saveFile(`${o.id}-proof.pdf`, await proofPdf(o.state, ctx, { designName: o.designName, total: o.total, ref: o.id, addons: o.addons })) })
  const upload = (files: File[]) => run('upload', async () => {
    if (!files.length) return
    const ids: string[] = []
    for (const f of files) ids.push(await putImage(await readImage(f, 1400), 'craft'))
    const withPhotos = await addCraftPhotos(o, ids)
    if (o.status === 'crafting') await setStatus(withPhotos, 'photo-sent')
  })
  const design = designs.find((d) => d.id === o.designId)
  const missingPhotos = photoIds(o.state).some((id) => !photos[id])
  return (
    <AdminShell>
      <Link to="/admin" className="link">‹ All orders</Link>
      <div className="admin-head">
        <h1 className="h1">{o.id} · {o.customer.name}</h1>
        <span className={'badge s-' + o.status}>{statusLabel(o.status)}</span>
      </div>
      <div className="admin-grid">
        <div className="card">
          <ShadowboxSVG state={o.state} photoSrc={photos} elements={elements} backgrounds={backgrounds} />
          {o.photosDeletedAt ? <p className="muted small">Customer photos were deleted on {fmtDate(o.photosDeletedAt)} (privacy rule).</p> : (
            <>
              <div className="row wrap">
                <button className="btn btn-primary" onClick={() => void doPack()} disabled={!!busy || missingPhotos || o.status === 'new'}><Icon name="download" size={18} /> {busy === 'pack' ? 'Building…' : 'Print pack (PDF)'}</button>
                <button className="btn btn-ghost" onClick={() => void doProof()} disabled={!!busy || missingPhotos}>{busy === 'proof' ? 'Building…' : 'Approved proof'}</button>
              </div>
              <p className="muted small">{o.status === 'new' ? 'The print pack opens once the payment is approved.' : 'Print pack: full artwork at real size with crop marks, a photo cut sheet, and the workshop pick list.'}</p>
            </>
          )}
        </div>
        <div className="stack-gap">
          <PaymentCard o={o} />
          {o.status !== 'new' && o.status !== 'cancelled' && (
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
                    <button className="btn btn-primary block" onClick={() => void run('ship', () => setStatus(o, 'shipped', ship))} disabled={!ship.tracking || !!busy}>Mark as shipped</button>
                    {o.feedback?.kind === 'change' && <button className="btn btn-ghost block" onClick={() => void run('redo', () => setStatus(o, 'crafting', { note: 'Fixing the change the customer asked for' }))}>Back to crafting for the change</button>}
                  </div>
                ) : (
                  <button className="btn btn-primary block" disabled={!!busy} onClick={() => void run('next', () => setStatus(o, next.id))}>Move to: {next.label}</button>
                )
              ) : <p className="muted">Delivered. Photos are deleted 3 days after delivery.</p>}
              {o.craftPhotos.length > 0 && !o.photosDeletedAt && (
                <>
                  <div className="craft-photos">{o.craftPhotos.map((c) => photos[c] && <img key={c} src={photos[c]} alt="Crafting photo" />)}</div>
                  {o.status === 'photo-sent' && (
                    <label className="btn btn-ghost block">Add more photos<input type="file" accept="image/*" multiple hidden onChange={(e) => { void upload(Array.from(e.target.files ?? [])); e.target.value = '' }} /></label>
                  )}
                </>
              )}
              {o.feedback && o.status === 'photo-sent' && (
                <p className={o.feedback.kind === 'love' ? 'ok-note' : 'err'}>
                  {o.feedback.kind === 'love' ? 'Customer loved it and approved shipping.' : `Customer asked for a change: “${o.feedback.note}”`}
                </p>
              )}
            </div>
          )}
          {/* New status = fresh suggested message. */}
          <MessagesCard key={`${o.status}-${o.payment.status}-${o.craftPhotos.length}`} o={o} />
          <div className="card">
            <h2 className="h2">Customer</h2>
            <dl className="dl">
              <dt>Phone</dt><dd>+{o.customer.phone}{o.customer.whatsapp ? ' (WhatsApp)' : ''}</dd>
              <dt>Address</dt><dd>{o.customer.address}, {o.customer.district}</dd>
              {o.customer.recipient && <><dt>Receiver</dt><dd>{o.customer.recipient}</dd></>}
              {o.customer.occasionDate && <><dt>Special day</dt><dd>{fmtDate(o.customer.occasionDate)}</dd></>}
              {o.customer.giftNote && <><dt>Gift card</dt><dd>{o.customer.giftNote}</dd></>}
              <dt>Price</dt><dd>{tk(o.subtotal)} + delivery {tk(o.delivery)} = <b>{tk(o.total)}</b></dd>
              <dt>Add-ons</dt><dd>{o.addons.join(', ') || 'None'}</dd>
              <dt>Design</dt><dd>{design?.name ?? o.designName} · {SIZES[o.state.size].label}</dd>
            </dl>
            {can(staff) && ['new', 'paid'].includes(o.status) && (
              <button className="btn btn-ghost danger block" disabled={!!busy} onClick={() => { if (confirmCancel()) void run('cancel', () => setStatus(o, 'cancelled')) }}>Cancel order</button>
            )}
          </div>
          <div className="card">
            <h2 className="h2">History</h2>
            <ul className="hist">{o.history.map((h, i) => <li key={i}><b>{statusLabel(h.status)}</b> <span className="muted small">{fmtDateTime(h.at)}{h.by ? ` · ${h.by}` : ''}</span>{h.note && <span className="small">{h.note}</span>}</li>)}</ul>
          </div>
        </div>
      </div>
    </AdminShell>
  )
}
// A plain confirm is fine for the team's own screen.
const confirmCancel = () => window.confirm('Cancel this order? Refund any payment yourself in bKash or Nagad.')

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
    try {
      for (const f of files) add.push(fileUrl(await putImage(await readImage(f, 900), 'asset')))
    } catch (e) { toast(errText(e)) }
    if (add.length) upd({ photos: [...d.photos, ...add] })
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
            <input type="file" accept="image/png,image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) try { setF({ ...f, src: fileUrl(await putImage(await readImage(file, 600, true), 'asset')) }) } catch (x) { toast(errText(x)) } }} />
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
            <label className="field grow"><span>Or pattern image</span><input type="file" accept="image/*" onChange={async (e) => { const file = e.target.files?.[0]; if (file) try { setBg({ ...bg, src: fileUrl(await putImage(await readImage(file, 1400), 'asset')) }) } catch (x) { toast(errText(x)) } }} /></label>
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
  const { settings, staff } = useDB()
  const s = settings
  const owner = can(staff)
  const [cleaning, setCleaning] = useState('')
  const num = (v: string) => Math.max(0, Math.round(+v || 0))
  return (
    <AdminShell>
      <div className="admin-head"><h1 className="h1">Settings</h1></div>
      {!owner && <p className="muted">Only the owner can change settings.</p>}
      <fieldset className="admin-grid plain" disabled={!owner}>
        <div className="card form">
          <h2 className="h2">Payments (checked by hand)</h2>
          <p className="muted small">Customers send money to these numbers and type the TrxID. You approve each one on the order page.</p>
          <label className="field"><span>bKash number</span><input id="set-bkash" type="tel" value={s.payNumbers.bkash} onChange={(e) => saveSettings({ ...s, payNumbers: { ...s.payNumbers, bkash: e.target.value.replace(/[^\d]/g, '') } })} /></label>
          <label className="field"><span>Nagad number</span><input id="set-nagad" type="tel" value={s.payNumbers.nagad} onChange={(e) => saveSettings({ ...s, payNumbers: { ...s.payNumbers, nagad: e.target.value.replace(/[^\d]/g, '') } })} /></label>
          <label className="field"><span>Account type</span>
            <select id="set-paytype" value={s.payType} onChange={(e) => saveSettings({ ...s, payType: e.target.value as typeof s.payType })}>
              <option value="send-money">Personal number: customers use “Send Money”</option>
              <option value="payment">Merchant number: customers use “Payment”</option>
            </select>
          </label>
          <label className="field"><span>Advance for cash on delivery</span><input id="set-adv" type="number" step={50} value={s.advance} onChange={(e) => saveSettings({ ...s, advance: num(e.target.value) })} /></label>
          <h2 className="h2">Prices</h2>
          {(Object.keys(SIZES) as SizeId[]).map((k) => (
            <label key={k} className="field"><span>{SIZES[k].label}</span><input id={'price-' + k} type="number" step={10} value={s.sizePrices[k]} onChange={(e) => saveSettings({ ...s, sizePrices: { ...s.sizePrices, [k]: num(e.target.value) } })} /></label>
          ))}
          <div className="row">
            <label className="field grow"><span>Delivery inside Dhaka</span><input id="set-del-dhaka" type="number" step={10} value={s.delivery.dhaka} onChange={(e) => saveSettings({ ...s, delivery: { ...s.delivery, dhaka: num(e.target.value) } })} /></label>
            <label className="field grow"><span>Outside Dhaka</span><input id="set-del-out" type="number" step={10} value={s.delivery.outside} onChange={(e) => saveSettings({ ...s, delivery: { ...s.delivery, outside: num(e.target.value) } })} /></label>
          </div>
          <h2 className="h2">Add-ons</h2>
          {s.addons.map((a, i) => (
            <label key={a.id} className="field"><span>{a.name}</span><input id={'addon-price-' + a.id} type="number" step={10} value={a.price} onChange={(e) => { const addons = [...s.addons]; addons[i] = { ...a, price: num(e.target.value) }; saveSettings({ ...s, addons }) }} /></label>
          ))}
        </div>
        <div className="card form">
          <h2 className="h2">Workshop and messages</h2>
          <label className="field"><span>WhatsApp business number (with 880)</span><input id="set-wa" value={s.whatsapp} onChange={(e) => saveSettings({ ...s, whatsapp: e.target.value.replace(/\D/g, '') })} /></label>
          <label className="field"><span>Boxes you can finish per day</span><input id="set-cap" type="number" min={1} value={s.dailyCapacity} onChange={(e) => saveSettings({ ...s, dailyCapacity: Math.max(1, num(e.target.value)) })} /></label>
          <label className="field"><span>Days to craft one order</span><input id="set-days" type="number" min={1} value={s.craftDays} onChange={(e) => saveSettings({ ...s, craftDays: Math.max(1, num(e.target.value)) })} /></label>
          <h2 className="h2">Privacy cleanup</h2>
          <ul className="muted small plain-list">
            <li>Customer photos and crafting photos: deleted 3 days after delivery.</li>
            <li>Unfinished designs: deleted 7 days after the last change.</li>
            <li>Orders with no confirmed payment: cancelled after 7 days, photos deleted.</li>
            <li>Order records (name, address, prices, history) are kept for your accounts.</li>
          </ul>
          <p className="muted small">This runs by itself every hour.</p>
          <button className="btn btn-ghost block" type="button" onClick={async () => {
            try { const r = await runCleanupNow(); setCleaning(`Done: ${r.files} pictures deleted, ${r.drafts} old designs, ${r.unpaidOrders} unpaid orders cancelled.`) } catch (e) { setCleaning(errText(e)) }
          }}>Run cleanup now</button>
          {cleaning && <p className="small">{cleaning}</p>}
        </div>
      </fieldset>
    </AdminShell>
  )
}

export function AdminTeam() {
  const { staff: me } = useDB()
  const [list, setList] = useState<Staff[]>([])
  const [f, setF] = useState<{ username: string; name: string; role: StaffRole; password: string }>({ username: '', name: '', role: 'crafter', password: '' })
  const [err, setErr] = useState('')
  const [pw, setPw] = useState('')
  const owner = can(me)
  useEffect(() => { if (owner) listStaff().then(setList).catch((e) => setErr(errText(e))) }, [owner])
  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    try { await addStaff(f); setList(await listStaff()); setF({ username: '', name: '', role: 'crafter', password: '' }); setErr('') } catch (x) { setErr(errText(x)) }
  }
  const upd = async (id: number, p: Parameters<typeof updateStaff>[1]) => {
    try { await updateStaff(id, p); setList(await listStaff()); toast('Saved') } catch (x) { toast(errText(x)) }
  }
  return (
    <AdminShell>
      <div className="admin-head"><h1 className="h1">Team</h1></div>
      {!owner ? (
        <div className="card form">
          <h2 className="h2">Change my password</h2>
          <p className="muted small">Ask the owner to reset your password or role.</p>
        </div>
      ) : (
        <div className="admin-grid">
          <div className="card">
            <h2 className="h2">Logins ({list.length})</h2>
            <table className="tbl stack">
              <thead><tr><th>Name</th><th>Role</th><th>Active</th></tr></thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.name}</b> <span className="muted small">@{s.username}</span></td>
                    <td>
                      <select aria-label={`${s.name} role`} value={s.role} disabled={s.id === me?.id} onChange={(e) => void upd(s.id, { role: e.target.value as StaffRole })}>
                        {(Object.keys(ROLE_LABEL) as StaffRole[]).map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </td>
                    <td><input type="checkbox" aria-label={`${s.name} active`} checked={s.active} disabled={s.id === me?.id} onChange={(e) => void upd(s.id, { active: e.target.checked })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h2 className="h2">Change my password</h2>
            <div className="row">
              <input id="my-pass" type="password" autoComplete="new-password" placeholder="New password, 8+ characters" value={pw} onChange={(e) => setPw(e.target.value)} />
              <button className="btn btn-primary" disabled={pw.length < 8 || !me} onClick={() => { if (me) void upd(me.id, { password: pw }).then(() => setPw('')) }}>Save</button>
            </div>
            <p className="muted small">Changing your password logs you out everywhere.</p>
          </div>
          <form className="card form" onSubmit={add}>
            <h2 className="h2">Add a team member</h2>
            <label className="field"><span>Name</span><input id="st-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
            <label className="field"><span>Username</span><input id="st-user" autoCapitalize="none" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></label>
            <label className="field"><span>Role</span>
              <select id="st-role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as StaffRole })}>
                {(Object.keys(ROLE_LABEL) as StaffRole[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            </label>
            <label className="field"><span>First password (8+ characters)</span><input id="st-pass" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
            {err && <p className="err" role="alert">{err}</p>}
            <button className="btn btn-primary block" type="submit" disabled={!f.name || f.username.length < 3 || f.password.length < 8}>Add login</button>
          </form>
        </div>
      )}
    </AdminShell>
  )
}

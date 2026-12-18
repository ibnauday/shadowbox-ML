import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import ShadowboxSVG, { layoutFor } from '../components/ShadowboxSVG'
import { BackBar, Icon, Shell, Steps } from '../components/ui'
import { SIZES } from '../data/catalog'
import { priceOf } from '../lib/price'
import { saveFile } from '../lib/save'
import { clearDraft, createOrder, photoIds, saveDraft, saveOrder, useDB, useImages } from '../lib/store'
import type { Order, OrderStatus } from '../lib/types'
import { fmtDate, fmtDateTime, normalisePhone, tk, validPhone, waLink } from '../lib/util'

function useDraft() {
  const { id = '' } = useParams()
  const db = useDB()
  const design = db.designs.find((d) => d.id === id)
  const draft = db.drafts[id] ?? (design ? { designId: id, state: design.defaults, addons: [], updatedAt: '' } : undefined)
  return { id, design, draft, ...db }
}

export function Review() {
  const { id, design, draft, settings, elements, backgrounds } = useDraft()
  const nav = useNavigate()
  const photos = useImages(draft ? photoIds(draft.state) : [])
  const [checks, setChecks] = useState({ names: false, date: false })
  if (!design || !draft) return <Missing />
  const s = draft.state
  const L = layoutFor(s)
  const keys = ['main', ...L.grid.map((g) => g.key)]
  const missing = keys.filter((k) => !s.photos[k]).length
  const p = priceOf(s, settings, elements, draft.addons)
  const toggle = (a: string) =>
    saveDraft({ ...draft, addons: draft.addons.includes(a) ? draft.addons.filter((x) => x !== a) : [...draft.addons, a] })
  const ok = !!s.photos.main && checks.names && (L.round || checks.date)
  return (
    <Shell bare>
      <BackBar to={`/edit/${id}`} title="Review your design" />
      <Steps at={2} />
      <div className="page">
        <div className="review-top">
          <div className="thumb-lg"><ShadowboxSVG state={s} photoSrc={photos} elements={elements} backgrounds={backgrounds} /></div>
          <div>
            <b>{design.name}</b>
            <span className="muted">{SIZES[s.size].label}</span>
            <Link to={`/edit/${id}`} className="link">Edit design</Link>
          </div>
        </div>

        <h2 className="h2">Final check</h2>
        <ul className="checklist">
          <li className={s.photos.main ? 'ok' : 'bad'}>
            <Icon name={s.photos.main ? 'check' : 'close'} size={18} />
            {s.photos.main ? 'Main photo added' : 'Add your main photo'}
          </li>
          <li className={missing ? 'warn' : 'ok'}>
            <Icon name={missing ? 'photo' : 'check'} size={18} />
            {missing ? `${missing} photo spot${missing > 1 ? 's' : ''} still show a sample picture. Add yours, or we will ask you on WhatsApp.` : 'All photos added'}
          </li>
          <li>
            <label className="tick"><input id="chk-names" type="checkbox" checked={checks.names} onChange={(e) => setChecks({ ...checks, names: e.target.checked })} /><span>Names are spelled right: <b>{s.title}</b>, <b>{s.subtitle}</b>, {s.books.join(', ')}</span></label>
          </li>
          {!L.round && (
            <li>
              <label className="tick"><input id="chk-date" type="checkbox" checked={checks.date} onChange={(e) => setChecks({ ...checks, date: e.target.checked })} /><span>The date is right: <b>{s.day} {s.month}</b></span></label>
            </li>
          )}
        </ul>

        <h2 className="h2">Make it extra special</h2>
        <div className="addons">
          {settings.addons.map((a) => (
            <label key={a.id} className={'addon' + (draft.addons.includes(a.id) ? ' on' : '')}>
              <input id={'addon-' + a.id} type="checkbox" checked={draft.addons.includes(a.id)} onChange={() => toggle(a.id)} />
              <div><b>{a.name}</b><span className="muted small">{a.desc}</span></div>
              <b>+{tk(a.price)}</b>
            </label>
          ))}
        </div>

        <PriceTable p={p} sizeLabel={SIZES[s.size].label} />
      </div>
      <div className="sticky-cta">
        <button className="btn btn-primary grow" disabled={!ok} onClick={() => nav(`/proof/${id}`)}>
          {ok ? 'See my PDF proof' : 'Tick the checks above'}
        </button>
      </div>
    </Shell>
  )
}

function PriceTable({ p, sizeLabel }: { p: ReturnType<typeof priceOf>; sizeLabel: string }) {
  return (
    <div className="price-table">
      <div><span>{sizeLabel}</span><span>{tk(p.base)}</span></div>
      {p.extras.map((e, i) => <div key={i}><span>{e.name} (3D)</span><span>{tk(e.price)}</span></div>)}
      {p.addonRows.map((a) => <div key={a.id}><span>{a.name}</span><span>{tk(a.price)}</span></div>)}
      <div className="total"><span>Total</span><span>{tk(p.total)}</span></div>
    </div>
  )
}

export function Proof() {
  const { id, design, draft, settings, elements, backgrounds } = useDraft()
  const nav = useNavigate()
  const photos = useImages(draft ? photoIds(draft.state) : [])
  const [img, setImg] = useState<string>()
  const [approved, setApproved] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const ready = draft ? photoIds(draft.state).every((pid) => photos[pid]) : false
  useEffect(() => {
    if (!draft || !ready) return
    let live = true
    import('../lib/export').then(({ rasterize }) => rasterize(draft.state, { photoSrc: photos, elements, backgrounds }, 900, { mode: 'preview', showFrame: true, watermark: 'PROOF · NOT FOR PRINT' }))
      .then((r) => live && setImg(r.data))
      .catch(() => live && setImg(''))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])
  if (!design || !draft) return <Missing />
  const p = priceOf(draft.state, settings, elements, draft.addons)
  const addonNames = p.addonRows.map((a) => a.name)
  const downloadPdf = async () => {
    setPdfBusy(true)
    try {
      const { proofPdf } = await import('../lib/export')
      const blob = await proofPdf(draft.state, { photoSrc: photos, elements, backgrounds }, { designName: design.name, total: p.total, ref: 'Draft', addons: addonNames })
      await saveFile(`shadowbox-proof-${design.id}.pdf`, blob)
    } finally { setPdfBusy(false) }
  }
  const share = waLink('', `Look at the Shadowbox I designed: "${draft.state.title}" (${SIZES[draft.state.size].short}). What do you think?`)
  return (
    <Shell bare>
      <BackBar to={`/review/${id}`} title="Your proof" />
      <Steps at={3} />
      <div className="page">
        <p className="muted">This is exactly how we will craft your box. The watermark will not be on the real gift.</p>
        <div className="proof">
          {img ? <img src={img} alt="Watermarked proof of your design" /> : img === '' ? (
            <ShadowboxSVG state={draft.state} photoSrc={photos} elements={elements} backgrounds={backgrounds} watermark="PROOF · NOT FOR PRINT" />
          ) : <div className="proof-wait">Preparing your proof…</div>}
        </div>
        <div className="row">
          <button className="btn btn-ghost grow" onClick={downloadPdf} disabled={pdfBusy}><Icon name="download" size={18} /> {pdfBusy ? 'Making…' : 'Save PDF'}</button>
          <a className="btn btn-ghost grow" href={share} target="_blank" rel="noreferrer"><Icon name="share" size={18} /> Ask family</a>
        </div>
        <label className="approve">
          <input id="approve" type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} />
          <span>I approve this design. Please craft it exactly like this proof.</span>
        </label>
      </div>
      <div className="sticky-cta">
        <Link to={`/edit/${id}`} className="btn btn-ghost">Edit</Link>
        <button className="btn btn-primary grow" disabled={!approved} onClick={() => nav(`/checkout/${id}`)}>Approve and pay</button>
      </div>
    </Shell>
  )
}

const DISTRICTS = 'Dhaka,Chattogram,Gazipur,Narayanganj,Sylhet,Rajshahi,Khulna,Barishal,Rangpur,Mymensingh,Cumilla,Cox’s Bazar,Bagerhat,Bandarban,Barguna,Bhola,Bogura,Brahmanbaria,Chandpur,Chapainawabganj,Chuadanga,Dinajpur,Faridpur,Feni,Gaibandha,Gopalganj,Habiganj,Jamalpur,Jashore,Jhalokathi,Jhenaidah,Joypurhat,Khagrachhari,Kishoreganj,Kurigram,Kushtia,Lakshmipur,Lalmonirhat,Madaripur,Magura,Manikganj,Meherpur,Moulvibazar,Munshiganj,Naogaon,Narail,Narsingdi,Natore,Netrokona,Nilphamari,Noakhali,Pabna,Panchagarh,Patuakhali,Pirojpur,Rajbari,Rangamati,Satkhira,Shariatpur,Sherpur,Sirajganj,Sunamganj,Tangail,Thakurgaon'.split(',')

export function Checkout() {
  const { id, design, draft, settings, elements, orders } = useDraft()
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', phone: '', whatsapp: true, district: 'Dhaka', address: '', recipient: '', occasionDate: '', giftNote: '' })
  const [method, setMethod] = useState('bkash')
  const [paying, setPaying] = useState(false)
  const [err, setErr] = useState('')
  if (!design || !draft) return <Missing />
  const p = priceOf(draft.state, settings, elements, draft.addons)
  const delivery = f.district === 'Dhaka' ? 80 : 130
  const total = p.total + delivery
  const advance = Math.min(settings.advance, total)
  const payNow = method === 'cod' ? advance : total
  // Push the date back when the workshop is full.
  const queue = orders.filter((o) => ['paid', 'printing', 'crafting'].includes(o.status)).length
  const extraDays = Math.floor(queue / Math.max(1, settings.dailyCapacity))
  const eta = new Date()
  eta.setDate(eta.getDate() + settings.craftDays + 2 + extraDays - (draft.addons.includes('express') ? 2 : 0))
  const set = (k: keyof typeof f, v: string | boolean) => setF({ ...f, [k]: v })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!f.name.trim()) return setErr('Please write your name.')
    if (!validPhone(f.phone)) return setErr('Please check your phone number, for example 01712 345678.')
    if (f.address.trim().length < 8) return setErr('Please write your full delivery address.')
    setErr('')
    setPaying(true)
  }
  const confirmPay = () => {
    const methodName = { bkash: 'bKash', nagad: 'Nagad', card: 'Card', cod: 'bKash advance + cash on delivery' }[method]!
    const order = createOrder({
      designId: design.id,
      designName: design.name,
      state: draft.state,
      addons: p.addonRows.map((a) => a.name),
      customer: { ...f, phone: normalisePhone(f.phone) },
      payment: { method: methodName, paid: payNow, due: total - payNow },
      total,
      status: 'paid',
    })
    clearDraft(design.id)
    nav(`/order/${order.id}?new=1`)
  }

  return (
    <Shell bare>
      <BackBar to={`/proof/${id}`} title="Delivery and payment" />
      <Steps at={4} />
      <form className="page form" onSubmit={submit}>
        <h2 className="h2">Your details</h2>
        <label className="field"><span>Your name</span><input id="c-name" autoComplete="name" value={f.name} onChange={(e) => set('name', e.target.value)} /></label>
        <label className="field"><span>Phone number</span><input id="c-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="01XXX XXXXXX" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></label>
        <label className="tick"><input id="c-wa" type="checkbox" checked={f.whatsapp} onChange={(e) => set('whatsapp', e.target.checked)} /> Send updates and the crafting photo to this number on WhatsApp</label>

        <h2 className="h2">Delivery</h2>
        <label className="field"><span>District</span>
          <select id="c-district" value={f.district} onChange={(e) => set('district', e.target.value)}>{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</select>
        </label>
        <label className="field"><span>Full address (house, road, area)</span><textarea id="c-address" rows={2} value={f.address} onChange={(e) => set('address', e.target.value)} /></label>
        <label className="field"><span>Receiver’s name, if it is a surprise (optional)</span><input id="c-recipient" value={f.recipient} onChange={(e) => set('recipient', e.target.value)} /></label>
        <label className="field"><span>When is the special day? (optional, we remind you next year)</span><input id="c-occasion" type="date" value={f.occasionDate} onChange={(e) => set('occasionDate', e.target.value)} /></label>
        {p.addonRows.some((a) => a.id === 'wrap') && (
          <label className="field"><span>Message for the gift card</span><textarea id="c-giftnote" rows={2} maxLength={120} value={f.giftNote} onChange={(e) => set('giftNote', e.target.value)} /></label>
        )}
        <div className="eta"><Icon name="truck" /> Arrives around <b>{fmtDate(eta)}</b>{extraDays > 0 && <span className="muted small"> (busy season)</span>}</div>

        <h2 className="h2">Payment</h2>
        <div className="pay-opts">
          {[
            ['bkash', 'bKash', 'Pay the full amount'],
            ['nagad', 'Nagad', 'Pay the full amount'],
            ['card', 'Card', 'Visa, Mastercard, Amex'],
            ['cod', `Pay ${tk(advance)} now`, 'Rest in cash when it arrives'],
          ].map(([v, t, d]) => (
            <label key={v} className={'pay' + (method === v ? ' on' : '')}>
              <input id={'pay-' + v} type="radio" name="pay" value={v} checked={method === v} onChange={() => setMethod(v)} />
              <b>{t}</b><span className="muted small">{d}</span>
            </label>
          ))}
        </div>
        <div className="price-table">
          <div><span>Design and add-ons</span><span>{tk(p.total)}</span></div>
          <div><span>Delivery ({f.district === 'Dhaka' ? 'inside Dhaka' : 'outside Dhaka'})</span><span>{tk(delivery)}</span></div>
          <div className="total"><span>Total</span><span>{tk(total)}</span></div>
          {method === 'cod' && <div><span>Pay now / on delivery</span><span>{tk(advance)} / {tk(total - advance)}</span></div>}
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="sticky-cta">
          <button className="btn btn-primary grow" type="submit">Pay {tk(payNow)}</button>
        </div>
      </form>

      {paying && (
        <div className="sheet-wrap" onClick={() => setPaying(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Payment" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head"><b>Payment</b></div>
            <div className="sheet-body">
              <p>On the live site, the secure {method === 'card' ? 'card' : method === 'nagad' ? 'Nagad' : 'bKash'} payment page opens here.</p>
              <p className="muted small">This preview takes no money. Tap below to place a test order.</p>
              <button className="btn btn-primary block" onClick={confirmPay}>Place test order for {tk(payNow)}</button>
            </div>
          </div>
        </div>
      )}
    </Shell>
  )
}

export const STATUS_STEPS: { id: OrderStatus; label: string; desc: string }[] = [
  { id: 'paid', label: 'Order confirmed', desc: 'Payment received and design approved' },
  { id: 'printing', label: 'Printing', desc: 'Your photos and stickers are being printed' },
  { id: 'crafting', label: 'Crafting', desc: 'Our artists are building your box by hand' },
  { id: 'photo-sent', label: 'Photo of your box', desc: 'Check the photo and tell us you love it' },
  { id: 'shipped', label: 'On the way', desc: 'With the courier' },
  { id: 'delivered', label: 'Delivered', desc: 'Enjoy your memories' },
]

export function OrderTrack() {
  const { oid } = useParams()
  const [q] = useSearchParams()
  const { orders, elements, backgrounds, settings } = useDB()
  const o = orders.find((x) => x.id === oid)
  const photos = useImages(o ? [...photoIds(o.state), ...o.craftPhotos] : [])
  const [changeNote, setChangeNote] = useState('')
  const [asking, setAsking] = useState(false)
  if (!o) return <Shell><div className="page empty"><p>We couldn’t find that order on this phone.</p><Link to="/orders" className="btn btn-primary">Find my order</Link></div></Shell>
  const at = STATUS_STEPS.findIndex((s) => s.id === o.status)
  const when = (st: OrderStatus) => o.history.filter((h) => h.status === st).pop()?.at
  const feedback = (kind: 'love' | 'change') => {
    saveOrder({ ...o, feedback: { kind, note: kind === 'change' ? changeNote : undefined, at: new Date().toISOString() } })
    setAsking(false)
  }
  return (
    <Shell>
      <div className="page">
        {q.get('new') && (
          <div className="thanks">
            <h1 className="h1">Thank you, {o.customer.name.split(' ')[0]}!</h1>
            <p>Your order <b>{o.id}</b> is confirmed. We’ll message you on WhatsApp at each step.</p>
          </div>
        )}
        <div className="order-head">
          <div className="thumb"><ShadowboxSVG state={o.state} photoSrc={photos} elements={elements} backgrounds={backgrounds} /></div>
          <div>
            <b>{o.designName}</b>
            <span className="muted">Order {o.id} · {SIZES[o.state.size].short}</span>
            <span className="muted small">{tk(o.total)} · {o.payment.due ? `${tk(o.payment.due)} due on delivery` : 'Paid'}</span>
          </div>
        </div>

        {o.craftPhotos.length > 0 && (
          <div className="craft">
            <h2 className="h2">Your box is ready!</h2>
            <div className="craft-photos">{o.craftPhotos.map((c) => photos[c] && <img key={c} src={photos[c]} alt="Your finished shadowbox" />)}</div>
            {o.feedback ? (
              <p className="ok-note">{o.feedback.kind === 'love' ? 'Thanks! We’re packing it for delivery.' : 'Got it. Our team will fix this and send a new photo.'}</p>
            ) : asking ? (
              <div className="form">
                <label className="field"><span>What should we change?</span><textarea id="change-note" rows={2} value={changeNote} onChange={(e) => setChangeNote(e.target.value)} /></label>
                <button className="btn btn-primary block" onClick={() => feedback('change')} disabled={!changeNote.trim()}>Send to the team</button>
              </div>
            ) : (
              <div className="row">
                <button className="btn btn-primary grow" onClick={() => feedback('love')}>I love it, send it!</button>
                <button className="btn btn-ghost" onClick={() => setAsking(true)}>Small change</button>
              </div>
            )}
          </div>
        )}

        <ol className="timeline">
          {STATUS_STEPS.map((s, i) => (
            <li key={s.id} className={i < at ? 'done' : i === at ? 'now' : ''}>
              <span className="dotc">{i <= at ? <Icon name="check" size={14} /> : null}</span>
              <div>
                <b>{s.label}</b>
                <span className="muted small">{i <= at && when(s.id) ? fmtDateTime(when(s.id)!) : s.desc}</span>
                {s.id === 'shipped' && o.tracking && i <= at && <span className="small">{o.courier} tracking: <b>{o.tracking}</b></span>}
              </div>
            </li>
          ))}
        </ol>
        <a className="btn btn-ghost block" href={waLink(settings.whatsapp, `Hi! I have a question about my order ${o.id}.`)} target="_blank" rel="noreferrer"><Icon name="chat" size={18} /> Ask about this order</a>
      </div>
    </Shell>
  )
}

export function Orders() {
  const { orders } = useDB()
  const [phone, setPhone] = useState('')
  const list: Order[] = phone ? orders.filter((o) => o.customer.phone === normalisePhone(phone)) : orders
  return (
    <Shell>
      <div className="page">
        <h1 className="h1">My orders</h1>
        <label className="search"><Icon name="search" /><input id="order-phone" type="tel" inputMode="tel" placeholder="Your phone number" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        {!list.length && <div className="empty"><p>No orders yet. Your orders will show here.</p><Link to="/c/all" className="btn btn-primary">Choose a design</Link></div>}
        <div className="list">
          {list.map((o) => (
            <Link key={o.id} to={`/order/${o.id}`} className="list-row">
              <div><b>{o.designName}</b><span className="muted">{o.id} · {fmtDate(o.createdAt)}</span></div>
              <span className={'badge s-' + o.status}>{STATUS_STEPS.find((s) => s.id === o.status)?.label ?? 'New'}</span>
            </Link>
          ))}
        </div>
      </div>
    </Shell>
  )
}

function Missing() {
  return <Shell><div className="page empty"><p>We couldn’t find this design.</p><Link className="btn btn-primary" to="/c/all">See designs</Link></div></Shell>
}

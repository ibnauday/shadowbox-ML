import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ALL_CATEGORIES, SIZES } from '../../shared/catalog'
import ShadowboxSVG from '../components/ShadowboxSVG'
import { DesignCard, Icon, Shell } from '../components/ui'
import { clearDraft, isLive, useDB, useImages } from '../lib/store'
import { fmtDate, tk } from '../../shared/util'
import { priceOf } from '../../shared/price'

export function Category() {
  const { cat = 'all' } = useParams()
  const { designs } = useDB()
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const current = ALL_CATEGORIES.find((c) => c.id === cat)
  const list = designs
    .filter((d) => isLive(d))
    .filter((d) => cat === 'all' || d.categories.includes(cat))
    .filter((d) => !q || `${d.name} ${d.tagline} ${d.categories.join(' ')}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <Shell>
      <div className="page">
        <h1 className="h1">{current ? current.name : 'All designs'}</h1>
        <label className="search">
          <Icon name="search" />
          <input id="design-search" type="search" placeholder="Search: birthday, dad, cricket…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="chips-scroll tight">
          <button className={'chip' + (cat === 'all' ? ' on' : '')} onClick={() => nav('/c/all')}>All</button>
          {ALL_CATEGORIES.map((c) => (
            <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} onClick={() => nav('/c/' + c.id)}>{c.name}</button>
          ))}
        </div>
        {list.length ? (
          <div className="cards-grid">{list.map((d) => <DesignCard key={d.id} d={d} />)}</div>
        ) : (
          <div className="empty">
            <p>No designs here yet. Tell us your idea and our designers will make it for you.</p>
            <Link className="btn btn-primary" to="/c/all">See all designs</Link>
          </div>
        )}
      </div>
    </Shell>
  )
}

export function DesignPage() {
  const { id } = useParams()
  const { designs, settings, elements, drafts } = useDB()
  const d = designs.find((x) => x.id === id)
  if (!d) return <Shell><div className="page empty"><p>This design is no longer available.</p><Link to="/c/all" className="btn btn-primary">See designs</Link></div></Shell>
  const draft = drafts[d.id]
  const p = priceOf(d.defaults, settings, elements)
  const ready = new Date()
  ready.setDate(ready.getDate() + settings.craftDays + 2)
  const sizes = d.product === 'round' ? (['round'] as const) : (['8x8', 'a4', 'a3'] as const)
  return (
    <Shell>
      <div className="gallery" aria-label="Design photos">
        <div className="gallery-item live">
          <ShadowboxSVG state={d.defaults} elements={elements} />
          <span className="tag">Live preview: you can change everything</span>
        </div>
        {d.photos.map((src, i) => (
          <div className="gallery-item" key={src}>
            <img src={src} alt={`${d.name}, crafted example ${i + 1}`} />
            <span className="tag tag-alt">Real crafted gift</span>
          </div>
        ))}
      </div>
      <div className="page">
        <h1 className="h1">{d.name}</h1>
        <p className="muted">{d.tagline}</p>
        <p className="big-price">{tk(p.total)} <span className="muted small">as shown{p.extraSum ? `, includes ${tk(p.extraSum)} of 3D pieces` : ''}</span></p>
        <div className="sizes">
          {sizes.map((s) => (
            <div key={s} className="size-pill"><b>{SIZES[s].short}</b><span>{tk(settings.sizePrices[s])}</span></div>
          ))}
        </div>
        <ul className="ticks">
          <li><Icon name="check" size={18} /> Real wooden shadowbox frame, handmade in layers</li>
          <li><Icon name="check" size={18} /> {d.product === 'round' ? '1 photo, 1 wish, mini books and bouquet' : `1 cut-out of your main photo + ${SIZES[d.defaults.size].grid} mini photos`}</li>
          <li><Icon name="check" size={18} /> Your names, date and message</li>
          <li><Icon name="check" size={18} /> Free PDF proof before you pay</li>
          <li><Icon name="check" size={18} /> Photo of your finished box on WhatsApp before delivery</li>
          <li><Icon name="truck" size={18} /> Arrives around {fmtDate(ready)} anywhere in Bangladesh</li>
        </ul>
      </div>
      <div className="sticky-cta">
        {draft ? (
          <>
            <Link to={`/edit/${d.id}`} className="btn btn-primary grow">Continue my design</Link>
            <button className="btn btn-ghost" onClick={() => clearDraft(d.id)}>Start over</button>
          </>
        ) : (
          <Link to={`/edit/${d.id}`} className="btn btn-primary grow">Customise this design</Link>
        )}
      </div>
    </Shell>
  )
}

export function Saved() {
  const { drafts, designs, elements } = useDB()
  const list = Object.values(drafts).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const photos = useImages(list.flatMap((x) => Object.values(x.state.photos).filter(Boolean).map((p) => p!.id)))
  return (
    <Shell>
      <div className="page">
        <h1 className="h1">My designs</h1>
        {!list.length && (
          <div className="empty">
            <p>Designs you start are saved here automatically, so you can finish them later.</p>
            <Link to="/c/all" className="btn btn-primary">Start a design</Link>
          </div>
        )}
        <div className="list">
          {list.map((dr) => {
            const d = designs.find((x) => x.id === dr.designId)
            return (
              <Link key={dr.designId} to={`/edit/${dr.designId}`} className="list-row">
                <div className="thumb"><ShadowboxSVG state={dr.state} photoSrc={photos} elements={elements} /></div>
                <div>
                  <b>{d?.name ?? 'Design'}</b>
                  <span className="muted">{dr.state.title} · {SIZES[dr.state.size].short}</span>
                  <span className="muted small">Saved {fmtDate(dr.updatedAt)}</span>
                </div>
                <span className="chev">›</span>
              </Link>
            )
          })}
        </div>
      </div>
    </Shell>
  )
}

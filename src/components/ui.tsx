import { useEffect, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ART } from '../data/elements'
import type { Design, ElementDef } from '../../shared/types'
import { useDB } from '../lib/store'
import { tk, waLink } from '../../shared/util'
import ShadowboxSVG from './ShadowboxSVG'

export function ElementIcon({ id, el, size = 44 }: { id: string; el?: ElementDef; size?: number }) {
  if (el?.src) return <img src={el.src} alt="" width={size} height={size} style={{ objectFit: 'contain' }} />
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      {ART[id] ?? <circle cx="50" cy="50" r="30" fill="#ddd" />}
    </svg>
  )
}

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const p: Record<string, ReactNode> = {
    clock: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2" />,
    users: <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c2.2.6 3.5 2.8 3.5 6" />,
    cash: <path d="M3 6h18v12H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 9v6M18 9v6" />,
    logout: <path d="M10 4H5v16h5M15 8l4 4-4 4M9 12h10" />,
    home: <path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
    grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
    heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
    box: <path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10" />,
    chat: <path d="M4 5h16v11H9l-5 4z" />,
    back: <path d="M15 5l-7 7 7 7" />,
    undo: <path d="M9 7H4v5M4 12a8 8 0 1 1 2.3 5.6" />,
    photo: <path d="M4 6h16v13H4zM4 16l5-5 4 4 3-3 4 4M15 10a1.5 1.5 0 1 0 0-.1" />,
    text: <path d="M5 6V4h14v2M12 4v16M8 20h8" />,
    sparkle: <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />,
    palette: <path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5 0-.8.7-1.5 1.5-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5zM7.5 11a.5.5 0 1 0 0-.1M10 7.5a.5.5 0 1 0 0-.1M14.5 7.5a.5.5 0 1 0 0-.1" />,
    ruler: <path d="M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2" />,
    check: <path d="M5 12l5 5 9-10" />,
    search: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />,
    share: <path d="M18 8a3 3 0 1 0-3-3M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />,
    download: <path d="M12 3v12M7 10l5 5 5-5M4 20h16" />,
    truck: <path d="M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.1M17 19a2 2 0 1 0 0-.1" />,
    camera: <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />,
    plus: <path d="M12 5v14M5 12h14" />,
    close: <path d="M6 6l12 12M18 6 6 18" />,
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {p[name]}
    </svg>
  )
}

export function Shell({ children, bare }: { children: ReactNode; bare?: boolean }) {
  const { settings } = useDB()
  const loc = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  return (
    <div className="app">
      {!bare && (
        <header className="top">
          <Link to="/" className="brand" aria-label="Shadowbox by Memory Lane, home">
            <span className="brand-main">Shadowbox</span>
            <span className="brand-sub">by Memory Lane</span>
          </Link>
          <div className="top-actions">
            <Link to="/c/all" className="icon-btn" aria-label="Search designs"><Icon name="search" /></Link>
            <a className="icon-btn top-wa" href={waLink(settings.whatsapp, 'Hi Memory Lane! I need help with a Shadowbox design.')} target="_blank" rel="noreferrer" aria-label="Help on WhatsApp"><Icon name="chat" /></a>
          </div>
        </header>
      )}
      <main className={bare ? 'bare' : ''}>{children}</main>
      {!bare && (
        <>
          <a className="wa-fab" href={waLink(settings.whatsapp, 'Hi Memory Lane! I need help with a Shadowbox design.')} target="_blank" rel="noreferrer" aria-label="Chat with us on WhatsApp">
            <Icon name="chat" size={24} />
          </a>
          <nav className="bottom-nav" aria-label="Main">
            <NavLink to="/" end><Icon name="home" /><span>Home</span></NavLink>
            <NavLink to="/c/all"><Icon name="grid" /><span>Designs</span></NavLink>
            <NavLink to="/saved"><Icon name="heart" /><span>My designs</span></NavLink>
            <NavLink to="/orders"><Icon name="box" /><span>Orders</span></NavLink>
          </nav>
        </>
      )}
    </div>
  )
}

export function DesignCard({ d }: { d: Design }) {
  const { settings, elements } = useDB()
  return (
    <Link to={`/d/${d.id}`} className="dcard">
      <div className="dcard-img">
        {d.photos[0] ? (
          <img src={d.photos[0]} alt={`${d.name} crafted shadowbox`} loading="lazy" />
        ) : (
          <ShadowboxSVG state={d.defaults} elements={elements} />
        )}
        {d.isNew && <span className="tag">New design</span>}
        {d.product === 'round' && <span className="tag tag-alt">Mini</span>}
      </div>
      <div className="dcard-body">
        <b>{d.name}</b>
        <span className="muted">{d.tagline}</span>
        <span className="price">from {tk(settings.sizePrices[d.defaults.size])}</span>
      </div>
    </Link>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <b>{title}</b>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

const STEPS = ['Design', 'Customise', 'Review', 'Proof', 'Pay']
export function Steps({ at }: { at: number }) {
  return (
    <ol className="steps" aria-label="Order steps">
      {STEPS.map((s, i) => (
        <li key={s} className={i < at ? 'done' : i === at ? 'now' : ''}>
          <span>{i < at ? '✓' : i + 1}</span>
          {s}
        </li>
      ))}
    </ol>
  )
}

export function BackBar({ to, title, right }: { to: string; title: string; right?: ReactNode }) {
  return (
    <div className="backbar">
      <Link to={to} className="icon-btn" aria-label="Back"><Icon name="back" /></Link>
      <b>{title}</b>
      <div>{right}</div>
    </div>
  )
}

import { Link } from 'react-router-dom'
import { CATEGORY_GROUPS } from '../../shared/catalog'
import { DesignCard, ElementIcon, Icon, Shell } from '../components/ui'
import { isLive, useDB } from '../lib/store'
import { tk } from '../../shared/util'

// Gift dates that matter in Bangladesh. Eid dates follow the moon and are estimates.
const OCCASIONS: { name: string; md: string; cat: string; year?: number }[] = [
  { name: 'New Year', md: '01-01', cat: 'newyear' },
  { name: "Valentine's Day", md: '02-14', cat: 'valentine' },
  { name: "Women's Day", md: '03-08', cat: 'birthday-her' },
  { name: 'Eid ul-Fitr', md: '03-10', cat: 'eid', year: 2027 },
  { name: 'Pohela Boishakh', md: '04-14', cat: 'friends' },
  { name: "Mother's Day", md: '05-09', cat: 'mother', year: 2027 },
  { name: 'Eid ul-Adha', md: '05-17', cat: 'eid', year: 2027 },
  { name: "Father's Day", md: '06-20', cat: 'father', year: 2027 },
  { name: 'Friendship Day', md: '08-01', cat: 'friends', year: 2027 },
  { name: "Teachers' Day", md: '10-05', cat: 'teacher' },
  { name: 'Christmas', md: '12-25', cat: 'christmas' },
]

function nextOccasion(craftDays: number) {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const list = OCCASIONS.flatMap((o) => {
    const years = o.year ? [o.year] : [now.getFullYear(), now.getFullYear() + 1]
    return years.map((y) => {
      const date = new Date(`${y}-${o.md}T00:00`)
      const orderBy = new Date(date)
      orderBy.setDate(orderBy.getDate() - craftDays - 2)
      return { ...o, date, orderBy }
    })
  })
    .filter((o) => o.orderBy >= now)
    .sort((a, b) => +a.date - +b.date)
  return list[0]
}

export default function Home() {
  const { designs, settings } = useDB()
  const live = designs.filter((d) => isLive(d))
  const trending = live.filter((d) => d.photos.length && d.product === 'capsule').slice(0, 8)
  const mini = live.filter((d) => d.product === 'round')
  const fresh = live.filter((d) => d.isNew)
  const occ = nextOccasion(settings.craftDays)
  const daysLeft = occ ? Math.round((+occ.orderBy - +new Date(new Date().toDateString())) / 864e5) : 0

  return (
    <Shell>
      <section className="hero">
        <div className="hero-text">
          <h1>Your memories, handmade into a 3D gift</h1>
          <p>Pick a design, add your photos and names, see it live, and we craft it by hand.</p>
          <div className="row">
            <Link to="/c/all" className="btn btn-primary">Choose a design</Link>
            <a href="#how" className="btn btn-ghost">How it works</a>
          </div>
        </div>
        <img src="designs/hero.jpg" alt="Four crafted Memory Lane shadowboxes: bestie, friends, birthday for her and birthday for him" className="hero-img" />
      </section>

      {occ && (
        <Link to={`/c/${occ.cat}`} className="occasion">
          <ElementIcon id={occ.cat === 'eid' ? 'moon' : occ.cat === 'christmas' ? 'xmas' : 'gift'} size={46} />
          <div>
            <b>{occ.name} is coming</b>
            <span>
              {daysLeft <= 0 ? 'Order today' : `Order within ${daysLeft} day${daysLeft > 1 ? 's' : ''}`} to receive it before {occ.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}
            </span>
          </div>
          <span className="chev">›</span>
        </Link>
      )}

      {CATEGORY_GROUPS.map((g) => (
        <section key={g.title} className="sec">
          <h2>{g.title}</h2>
          <div className="chips-scroll">
            {g.items.map((c) => (
              <Link key={c.id} to={`/c/${c.id}`} className="cat">
                <span className="cat-ico"><ElementIcon id={c.icon} size={40} /></span>
                <span>{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <section className="sec">
        <div className="sec-head"><h2>Customer favourites</h2><Link to="/c/all">See all</Link></div>
        <div className="cards-scroll">{trending.map((d) => <DesignCard key={d.id} d={d} />)}</div>
      </section>

      {mini.length > 0 && (
        <section className="promo">
          <img src={mini[0].photos[0]} alt="Miniature Round Canvas on a wooden stand" />
          <div>
            <span className="kicker">Small gift, big smile</span>
            <h2>Miniature Round Canvas</h2>
            <p>4.7 inch canvas with stand. 1 photo, 1 wish, mini books and a bouquet.</p>
            <Link to={`/d/${mini[0].id}`} className="btn btn-primary">Make one for {tk(settings.sizePrices.round)}</Link>
          </div>
        </section>
      )}

      <section className="sec" id="how">
        <h2>How it works</h2>
        <ol className="how">
          {[
            ['grid', 'Choose a design', 'Browse by occasion or by the person you love.'],
            ['photo', 'Make it yours', 'Tap to add photos, names, dates and little elements.'],
            ['check', 'Approve your proof', 'Check the PDF proof, then pay by bKash, Nagad or card.'],
            ['camera', 'See it before it ships', 'We send you a photo of your finished box on WhatsApp.'],
          ].map(([i, t, d]) => (
            <li key={t}><span className="how-ico"><Icon name={i} /></span><div><b>{t}</b><span>{d}</span></div></li>
          ))}
        </ol>
      </section>

      {fresh.length > 0 && (
        <section className="sec">
          <div className="sec-head"><h2>New designs</h2></div>
          <div className="cards-scroll">{fresh.map((d) => <DesignCard key={d.id} d={d} />)}</div>
        </section>
      )}

      <footer className="foot">
        <b>Shadowbox by Memory Lane</b>
        <span>Handmade in Dhaka · Delivery across Bangladesh</span>
        <Link to="/admin">Team login</Link>
      </footer>
    </Shell>
  )
}

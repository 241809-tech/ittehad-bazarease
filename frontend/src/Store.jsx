import React, { useState, useEffect } from 'react'
import {
  Routes,
  Route,
  Link,
  NavLink,
  useNavigate,
  useParams,
  useSearchParams,
  useLocation,
} from 'react-router-dom'
import {
  ShoppingBag,
  ArrowUpRight,
  Search,
  Truck,
  MapPin,
  MessageCircle,
  Menu,
  X,
  ArrowRight,
  SlidersHorizontal,
  UserRound,
  Plus,
} from 'lucide-react'
import { useShop, Brand, Form, Photo, Action, Wait, useLoad } from './shared'
import { addLine, filterProducts, money } from './logic'
import { Bag, Tracking } from './Checkout'

function Contact({ id }) {
  const { shop } = useShop()
  const info = useLoad(id ? 'shop?product=' + id : null)
  const url = id ? info.data?.whatsapp : shop.whatsapp
  return url ? (
    <a className="assist" target="_blank" rel="noreferrer" href={url}>
      <MessageCircle />
      Ask on WhatsApp
    </a>
  ) : (
    <span className="muted">
      WhatsApp unavailable · <Link to="/visit">Visit our shop</Link>
    </span>
  )
}
function Visit() {
  const { shop } = useShop()
  return (
    <section className="split">
      <div>
        <small>OUR STORE</small>
        <h1>{shop.name}</h1>
        <p>{shop.address}</p>
        <p>See the fabric in person, discuss marked designs and pick up confirmed orders here.</p>
        <a className="btn" href={shop.maps} target="_blank" rel="noreferrer">
          Google Maps <ArrowUpRight />
        </a>{' '}
        <a
          className="btn line"
          href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(shop.address)}
          target="_blank"
          rel="noreferrer"
        >
          Directions
        </a>
        <p>
          <Contact />
        </p>
      </div>
      <img className="photo" src="/look1.jpg" alt="Ivory cotton kurta" />
    </section>
  )
}
function Cards({ list }) {
  const { cart, setCart, say } = useShop()
  return list.length ? (
    <div className="cards">
      {list.map((p) => (
        <article key={p.id}>
          <Link to={'/product/' + p.id}>
            <div className="frame">
              <Photo p={p} />
              {p.quantity <= 2 && (
                <b className="badge">{p.quantity ? 'Only ' + p.quantity + ' left' : 'Sold out'}</b>
              )}
            </div>
            <div className="meta">
              {p.category} · {p.colour} / {p.size}
            </div>
            <h3>{p.name}</h3>
            {money(p.online_price)} <span className="muted">reference</span>
          </Link>
          {p.available && (
            <Action
              className="quick"
              aria-label={'Add ' + p.sku + ' to bag'}
              onClick={() => {
                setCart(addLine(cart, p, 1))
                say('Added to bag')
              }}
            >
              <Plus />
            </Action>
          )}
        </article>
      ))}
    </div>
  ) : (
    <p className="empty">No designs found. Try a different selection.</p>
  )
}
function Home() {
  const { products, shop } = useShop()
  const popular = shop.popular.map((id) => products.find((p) => p.id == id)).filter(Boolean)
  const categories = [...new Set(products.map((p) => p.category))]
  return (
    <>
      <div className="hero">
        <div className="intro">
          <small>
            <i /> ITTEHAD FASHION &nbsp; / &nbsp; KOT ADDU
          </small>
          <h1>
            Rooted in
            <br />
            <em>tradition.</em>
          </h1>
          <p>Discover embroidered lawn, soft cotton and everyday favourites from our family shop.</p>
          <Link className="btn primary" to="/shop">
            Shop now <ArrowRight />
          </Link>
        </div>
        <div className="cover">
          <img src="/look0.jpg" alt="Sage embroidered lawn with a sheer dupatta" />
        </div>
      </div>
      <div className="benefits">
        <span>
          <MapPin />
          Pickup at Dhoom Chowk
        </span>
        <span>
          <Truck />
          Home delivery
        </span>
        <span>
          <MessageCircle />
          Bargain in store on marked designs
        </span>
      </div>
      <section>
        <div className="sectionhead">
          <h2>New arrivals</h2>
          <Link to="/shop">
            View all <ArrowUpRight />
          </Link>
        </div>
        <div className="chips">
          {categories.map((c) => (
            <Link className="chip" key={c} to={'/shop?category=' + encodeURIComponent(c)}>
              {c}
            </Link>
          ))}
        </div>
        <Cards list={products.slice(0, 4)} />
      </section>
      {popular.length > 0 && (
        <section>
          <h2>Popular at Ittehad</h2>
          <Cards list={popular} />
        </section>
      )}
    </>
  )
}
function Shop() {
  const { products } = useShop()
  const [params, set] = useSearchParams(),
    q = Object.fromEntries(params)
  const list = filterProducts(products, q),
    page = Math.max(1, Math.min(Math.ceil(list.length / 8), Number(q.page) || 1))
  const change = (k, v) => {
    const next = new URLSearchParams(params)
    next.delete('page')
    v ? next.set(k, v) : next.delete(k)
    set(next, { replace: true })
  }
  return (
    <section>
      <small>ITTEHAD FASHION</small>
      <h1>Shop the collection</h1>
      <div className="filters">
        <label>
          Search
          <input
            type="search"
            placeholder="Name or SKU"
            value={q.q || ''}
            onChange={(e) => change('q', e.target.value)}
          />
        </label>
        {Object.entries({
          category: null,
          size: null,
          colour: null,
          stock: ['Available', 'Sold out'],
          sort: ['Newest', 'Lowest price', 'Highest price', 'Name'],
        }).map(([key, opts]) => (
          <label key={key}>
            {key}
            <select value={q[key] || ''} onChange={(e) => change(key, e.target.value)}>
              {key !== 'sort' && <option value="">All</option>}
              {(opts || [...new Set(products.map((p) => p[key]))]).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        {['min', 'max'].map((k) => (
          <label key={k}>
            {k} PKR
            <input
              type="number"
              min="0"
              value={q[k] || ''}
              onChange={(e) => change(k, e.target.value)}
            />
          </label>
        ))}
      </div>
      <div className="row">
        <span>
          {list.length} {list.length === 1 ? 'style' : 'styles'}
        </span>
        <button className="plain" onClick={() => set({})}>
          <SlidersHorizontal /> Reset filters
        </button>
      </div>
      <Cards list={list.slice((page - 1) * 8, page * 8)} />
      {list.length > 8 && (
        <div className="row">
          <button disabled={page <= 1} onClick={() => change('page', page - 1)}>
            Previous
          </button>
          Page {page}
          <button disabled={page * 8 >= list.length} onClick={() => change('page', page + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  )
}
function Product() {
  const { id } = useParams()
  const { products } = useShop()
  const load = useLoad('products/' + id)
  if (!load.data) return <Wait load={load} />
  return <Detail key={id} p={load.data} products={products} />
}
function Detail({ p, products }) {
  const { cart, setCart, say } = useShop()
  const [idx, choose] = useState(0),
    [n, qty] = useState(1)
  const go = useNavigate()
  function add(buy) {
    setCart(addLine(cart, p, n))
    if (buy) go('/checkout')
    else say('Added to your bag')
  }
  return (
    <>
      <section className="split">
        <div>
          <div className="frame">
            <Photo p={p} index={idx} />
          </div>
          {p.images.length > 1 && (
            <div className="chips">
              {p.images.map((im, i) => (
                <button key={im.id} className={idx === i ? 'primary' : ''} onClick={() => choose(i)}>
                  Photo {i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <small>
            {p.category} / {p.sku}
          </small>
          <h1>{p.name}</h1>
          <h3>{money(p.online_price)} · Online reference</h3>
          <p>
            {p.description || p.colour + ' ' + p.category.toLowerCase() + ' · Design ' + p.design_code}
          </p>
          <p>{p.notice || 'Fixed price'}</p>
          <strong>Colour & size</strong>
          <div className="chips">
            {products
              .filter((v) => v.design_code === p.design_code)
              .map((v) => (
                <Link
                  key={v.id}
                  className={'chip ' + (p.id === v.id ? 'selected' : '')}
                  to={'/product/' + v.id}
                >
                  {v.colour} / {v.size}
                </Link>
              ))}
          </div>
          {p.available ? (
            <>
              <label>
                Quantity · {p.quantity} available
                <input
                  className="short"
                  type="number"
                  min="1"
                  max={p.quantity}
                  value={n}
                  onChange={(e) => qty(+e.target.value)}
                />
              </label>
              <div className="row">
                <Action className="primary" onClick={() => add(false)}>
                  Add to bag <ShoppingBag />
                </Action>
                <Action onClick={() => add(true)}>Buy now</Action>
              </div>
            </>
          ) : (
            <h3>Sold out</h3>
          )}
          <p>Free shop pickup or delivery by arrangement.</p>
          <Contact id={p.id} />
        </div>
      </section>
      <section>
        <h2>More designs</h2>
        <Cards list={products.filter((v) => v.id !== p.id).slice(0, 4)} />
      </section>
    </>
  )
}
export default function Store() {
  const { cart, shop } = useShop()
  const go = useNavigate(),
    loc = useLocation()
  const [menu, toggle] = useState(false),
    [search, show] = useState(false)
  useEffect(() => {
    toggle(false)
    show(false)
  }, [loc])
  return (
    <>
      <div className="strip">Shop online · Collect in Kot Addu or request home delivery</div>
      <header>
        <button className="mobile icon" aria-label="Toggle menu" onClick={() => toggle(!menu)}>
          {menu ? <X /> : <Menu />}
        </button>
        <Link to="/">
          <Brand />
        </Link>
        <nav className={menu ? 'open' : ''}>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/shop">Shop</NavLink>
          <NavLink to="/track">Track order</NavLink>
          <NavLink to="/visit">Visit us</NavLink>
        </nav>
        <div className="tools">
          <button className="icon" aria-label="Search designs" onClick={() => show(!search)}>
            <Search />
          </button>
          <Link aria-label="Staff login" to="/staff">
            <UserRound />
          </Link>
          <Link aria-label="Shopping bag" to="/bag">
            <ShoppingBag />
            <b>{cart.reduce((s, r) => s + r.quantity, 0)}</b>
          </Link>
        </div>
      </header>
      {search && (
        <Form className="search" save={(d) => go('/shop?q=' + encodeURIComponent(d.q))}>
          <input
            aria-label="Search products"
            name="q"
            autoFocus
            placeholder="Search name, colour or design"
          />
          <button>Search</button>
        </Form>
      )}
      <main>
        <Routes>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="visit" element={<Visit />} />
          <Route path="product/:id" element={<Product />} />
          <Route path="bag" element={<Bag />} />
          <Route path="checkout" element={<Bag checkout />} />
          <Route path="track" element={<Tracking />} />
          <Route
            path="*"
            element={
              <section>
                Page unavailable. <Link to="/">Home</Link>
              </section>
            }
          />
        </Routes>
      </main>
      <footer>
        <div>
          <Brand />
          <p>
            {shop.name}
            <br />
            {shop.address}
          </p>
        </div>
        <div>
          <Link to="/shop">All designs</Link>
          <Link to="/track">Track order</Link>
          <Link to="/staff">Staff sign in</Link>
        </div>
        <div>
          <Link to="/visit">Pickup & directions</Link>
          <Contact />
        </div>
      </footer>
    </>
  )
}

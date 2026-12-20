import React, { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useShop, Photo, Field, Action, Form, useLoad, Wait, Status } from './shared'
import { money, total } from './logic'
import { sendOnce } from './api'
export function Bag({ checkout = false }) {
  const { cart, setCart, products, refresh } = useShop()
  const [method, choose] = useState('Pickup')
  const go = useNavigate()
  const rows = cart.map((r) => ({ ...r, p: products.find((p) => p.id === r.id) }))
  const blocked = rows.some(
    (r) => !r.p || r.p.quantity < r.quantity || !Number.isInteger(r.quantity) || r.quantity < 1,
  )
  const stale = rows.some((r) => r.p && +r.p.online_price !== r.unit_price)
  function update(id, n) {
    setCart(cart.map((r) => (r.id === id ? { ...r, quantity: n } : r)))
  }
  async function place(data) {
    const items = cart.map((l) => ({
      product_id: +l.id,
      unit_price: l.unit_price,
      quantity: l.quantity,
    }))
    if (!data.delivery_notes) delete data.delivery_notes
    try {
      const o = await sendOnce('orders', { ...data, items }, 'placement_key')
      setCart([])
      go('/track', { replace: true, state: { token: o.tracking_token } })
    } catch (e) {
      await refresh()
      throw e
    }
  }
  if (!cart.length)
    return (
      <section>
        <h1>Your bag is empty</h1>
        <Link className="btn" to="/shop">
          Explore designs
        </Link>
      </section>
    )
  return (
    <section>
      <h1>{checkout ? 'Guest checkout' : 'Shopping bag'}</h1>
      <div className="split start">
        <div>
          {rows.map(({ id, p, quantity, unit_price }) => (
            <div className="bagitem" key={id}>
              {p && <Photo p={p} />}
              <div>
                <h3>{p ? p.name : 'Design unavailable'}</h3>
                <p>
                  {p?.colour} / {p?.size} · {money(unit_price)} each
                </p>
                {p && +p.online_price !== unit_price && <b>New price {money(p.online_price)}</b>}
                {p && (
                  <label>
                    Quantity
                    <input
                      type="number"
                      min="1"
                      max={p.quantity}
                      className="short"
                      value={quantity || ''}
                      onChange={(e) => update(id, +e.target.value)}
                    />
                  </label>
                )}
                {p && quantity > p.quantity && <b>Only {p.quantity} available</b>}
                <button className="plain" onClick={() => setCart(cart.filter((r) => r.id !== id))}>
                  Remove
                </button>
              </div>
              <strong>{money(quantity * unit_price)}</strong>
            </div>
          ))}
          <button className="plain" onClick={() => confirm('Clear your shopping bag?') && setCart([])}>
            Clear bag
          </button>
          {stale && (
            <button
              onClick={() =>
                setCart(
                  rows.map((r) => ({
                    id: r.id,
                    quantity: r.quantity,
                    unit_price: r.p ? +r.p.online_price : r.unit_price,
                  })),
                )
              }
            >
              Accept updated prices
            </button>
          )}
          {blocked && <p role="alert">Adjust quantities or remove unavailable designs to continue.</p>}
        </div>
        <div className="panel">
          <small>ORDER SUMMARY</small>
          <h2>{money(total(cart))}</h2>
          <p>
            Pending orders do not reserve stock. Wait for shop confirmation. Delivery charges are
            separate.
          </p>
          {checkout ? (
            <Form save={place}>
              <Field name="name" label="Full name" maxLength={120} />
              <Field
                name="phone"
                label="Mobile number"
                type="tel"
                placeholder="03XXXXXXXXX"
                pattern="(0|[+]92)3[0-9]{9}"
              />
              <Field
                name="delivery_method"
                label="Receive your order"
                options={['Pickup', 'Delivery']}
                onChange={(e) => choose(e.target.value)}
              />
              {method === 'Delivery' ? (
                <>
                  <Field name="address" label="Delivery address" minLength={5} maxLength={500} />
                  <Field optional name="delivery_notes" label="Directions (optional)" maxLength={500} />
                </>
              ) : (
                <p>Collect at Dhoom Chowk, Kot Addu.</p>
              )}
              <Field
                name="payment_preference"
                label="Payment preference"
                options={[
                  { id: 'Cash', name: 'Cash at handover' },
                  { id: 'Manual', name: 'Arrange payment with shop' },
                ]}
              />
              <p>No payment is taken online. SadaPay is unavailable.</p>
              <label className="check">
                <input type="checkbox" key={JSON.stringify(cart)} required />I reviewed the items and
                online prices.
              </label>
              <button disabled={blocked || stale} className="primary">
                Place order
              </button>
            </Form>
          ) : (
            <button className="primary" disabled={blocked || stale} onClick={() => go('/checkout')}>
              Checkout
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
export function Tracking() {
  const loc = useLocation()
  const [token, set] = useState(loc.state?.token || '')
  const load = useLoad(token ? 'orders/track/' + encodeURIComponent(token) : null)
  const o = load.data
  const { say } = useShop()
  const steps = [
    'Pending',
    'Confirmed',
    'Ready',
    ...(o?.delivery_method === 'Delivery' ? ['Dispatched'] : []),
    'Completed',
  ]
  return (
    <section className="narrow">
      <h1>Track order</h1>
      <Form
        save={(d) => {
          set(d.token.trim())
          load.refresh()
        }}
      >
        <Field
          label="Private tracking token"
          name="token"
          value={token}
          autoComplete="off"
          pattern="[a-f0-9]{48}"
        />
        <button>Check status</button>
      </Form>
      {token && !o && <Wait load={load} />}
      {o && (
        <div className="panel">
          <h2>Order #{o.id}</h2>
          <p>Save this token privately. Anyone with it can view this summary.</p>
          <code>{token}</code>
          <Action
            className="plain"
            onClick={async () => {
              await navigator.clipboard.writeText(token)
              say('Token copied')
            }}
          >
            Copy token
          </Action>
          <div className="row">
            <Status>{o.status}</Status>
            {o.delivery_method} · {o.payment_status === 'NotDue' ? 'No payment due' : o.payment_status}
          </div>
          {o.status !== 'Cancelled' && (
            <ol className="timeline">
              {steps.map((s, i) => (
                <li key={s} className={i <= steps.indexOf(o.status) ? 'done' : ''}>
                  {s}
                </li>
              ))}
            </ol>
          )}
          {o.status === 'Pending' && (
            <p>Awaiting shop confirmation. Stock is not reserved. Contact the shop for cancellation.</p>
          )}
          {o.items.map((i) => (
            <p key={i.sku}>
              {i.quantity} × {i.name} ({i.sku}) · {money(i.unit_price)}
            </p>
          ))}
          <h3>Total {money(o.total)}</h3>
          <Link to="/visit">Shop details</Link>
        </div>
      )}
    </section>
  )
}

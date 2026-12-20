import React, { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { ScanLine, Printer } from 'lucide-react'
import { api, sendOnce } from './api'
import { useShop, Action, Field, Form, Grid, Status } from './shared'
import { date, total, money } from './logic'
export function Receipt({ sale, onHandover }) {
  return (
    <div className="panel receipt">
      <small>ITTEHAD FASHION · KOT ADDU</small>
      <h2>Receipt #{sale.id}</h2>
      <p>
        {date(sale.sold_at)} · Staff #{sale.worker_id}
      </p>
      <Status>{sale.status}</Status> {sale.payment.payment_status} ·{' '}
      {sale.order_id ? 'Order #' + sale.order_id : 'Counter cash'}
      <Grid
        heads={['Item', 'Qty', 'Unit price', 'Subtotal']}
        rows={sale.items.map((i) => [
          i.name + ' · ' + i.sku,
          i.quantity,
          money(i.unit_price),
          money(i.quantity * i.unit_price),
        ])}
      />
      <h3>Total {money(sale.total)}</h3>
      {sale.fulfilled_at ? (
        <p>Handed over {date(sale.fulfilled_at)}</p>
      ) : (
        !sale.order_id &&
        sale.status === 'Confirmed' && (
          <Action
            onClick={async () => {
              if (confirm('Has the customer received the goods?'))
                onHandover(await api('sales/' + sale.id + '/handover', 'POST'))
            }}
          >
            Record handover
          </Action>
        )
      )}
      <button className="line" onClick={() => window.print()}>
        <Printer />
        Print receipt
      </button>
    </div>
  )
}
export default function Counter() {
  const { run, say, refresh } = useShop()
  const [rows, set] = useState([]),
    [matches, show] = useState([]),
    [sale, finish] = useState(null)
  const [camera, start] = useState(false),
    [hint, tell] = useState('')
  const video = useRef()
  function add(p) {
    if (!p.quantity) throw Error('This variant is sold out.')
    if (rows.some((r) => r.id === p.id)) throw Error('Already added. Change the quantity below.')
    if (rows.length >= 50) throw Error('Up to 50 products per transaction.')
    set([...rows, { ...p, stock: p.quantity, quantity: 1, unit_price: +p.online_price }])
    show([])
    tell('')
  }
  async function scan(value) {
    const token = value.trim()
    if (!/^[a-f0-9]{48}$/.test(token)) throw Error('Use a valid Ittehad QR label.')
    const p = await api('qr/' + token)
    add({ ...p, qr_value: token })
  }
  useEffect(() => {
    if (!camera) return
    let stream,
      timer,
      closed = false
    const el = video.current,
      canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d', { willReadFrequently: true })
    async function open() {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices) throw Error()
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        })
        if (closed) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        el.srcObject = stream
        await el.play()
        if (closed) return
        timer = setInterval(() => {
          if (!el.videoWidth) return
          canvas.width = el.videoWidth
          canvas.height = el.videoHeight
          ctx.drawImage(el, 0, 0)
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const code = jsQR(pixels.data, canvas.width, canvas.height)
          if (code) {
            clearInterval(timer)
            start(false)
            run(() => scan(code.data))
          }
        }, 200)
      } catch {
        if (!closed) {
          tell('Camera unavailable. Allow access on HTTPS or localhost, or enter the label below.')
          start(false)
        }
      }
    }
    open()
    return () => {
      closed = true
      clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [camera])
  function edit(id, patch) {
    set(rows.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }
  async function pay() {
    if (!rows.length || !confirm('Confirm sale for ' + money(total(rows)) + ' in cash?')) return
    const items = rows.map((p) => ({
      product_id: +p.id,
      qr_value: p.qr_value,
      quantity: +p.quantity,
      unit_price: +p.unit_price,
    }))
    const receipt = await sendOnce('sales', { cash_received: true, items })
    start(false)
    finish(receipt)
    set([])
    show([])
    run(refresh)
  }
  if (sale)
    return (
      <>
        <Receipt sale={sale} onHandover={finish} />
        <button onClick={() => finish(null)}>New sale</button>
      </>
    )
  return (
    <div className="split start">
      <div className="panel">
        <h3>Identify an item</h3>
        <button
          onClick={() => {
            tell('')
            start(!camera)
          }}
        >
          <ScanLine />
          {camera ? 'Stop camera' : 'Scan QR'}
        </button>
        {camera && <video muted playsInline ref={video} />}
        <p>{hint}</p>
        <Form
          save={async (d, f) => {
            start(false)
            await scan(d.token)
            f.reset()
          }}
        >
          <Field name="token" label="QR token" autoComplete="off" />
          <button className="line">Look up QR</button>
        </Form>
        <Form
          save={async (d) => {
            start(false)
            const list = await api('counter/products?q=' + encodeURIComponent(d.q))
            show(list)
            if (!list.length) say('No matching labelled products')
          }}
        >
          <Field name="q" label="Name or SKU" />
          <button className="line">Find product</button>
        </Form>
        {matches.map((p) => (
          <Action className="plain" key={p.id} onClick={() => add(p)}>
            {p.sku} · {p.name} · {p.quantity} left
          </Action>
        ))}
      </div>
      <div className="panel">
        <h3>Review sale</h3>
        {!rows.length && (
          <p>Scan or find an item. Stock changes only after you confirm the cash sale.</p>
        )}
        <Form save={pay}>
          {rows.map((p) => (
            <div key={p.id} className="item">
              <strong>
                {p.name} · {p.sku}
              </strong>
              <p>
                {p.colour} / {p.size} · {p.stock} available · {money(p.online_price)}
              </p>
              <div className="fields">
                <label>
                  Quantity
                  <input
                    type="number"
                    min="1"
                    max={p.stock}
                    required
                    value={p.quantity}
                    onChange={(e) => edit(p.id, { quantity: e.target.value })}
                  />
                </label>
                <label>
                  Agreed price
                  <input
                    type="number"
                    min="0"
                    step=".01"
                    required
                    readOnly={!p.bargaining_flag}
                    value={p.unit_price}
                    onChange={(e) => edit(p.id, { unit_price: e.target.value })}
                  />
                </label>
              </div>
              <button
                type="button"
                className="plain"
                onClick={() => set(rows.filter((r) => r.id !== p.id))}
              >
                Remove
              </button>
            </div>
          ))}
          <h2>{money(total(rows))}</h2>
          <label className="check">
            <input required type="checkbox" key={JSON.stringify(rows)} />
            Cash received in full
          </label>
          <button className="primary" disabled={!rows.length || camera}>
            Confirm sale
          </button>
        </Form>
      </div>
    </div>
  )
}

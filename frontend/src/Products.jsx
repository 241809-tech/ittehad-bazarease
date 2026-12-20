import React, { useState, useEffect } from 'react'
import { useShop, useLoad, Action, Grid, Num, Form, Field, Wait } from './shared'
import { date, money, exportCSV } from './logic'
import { api, imageURL } from './api'
function Categories({ cats }) {
  const [id, set] = useState('')
  const row = cats.data.find((c) => c.id === id)
  async function save(d, f) {
    if (!d.description) delete d.description
    await api('categories' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', d)
    f.reset()
    set('')
    cats.refresh()
  }
  return (
    <details className="panel">
      <summary>Manage categories</summary>
      <Form save={save} key={id}>
        <div className="fields">
          <Field name="name" label="Category name" value={row?.name} />
          <Field name="description" label="Description" optional value={row?.description} />
        </div>
        <button>{row ? 'Update category' : 'Add category'}</button>
        {row && (
          <button type="button" className="line" onClick={() => set('')}>
            Cancel
          </button>
        )}
      </Form>
      <Grid
        heads={['Name', 'Description', 'Actions']}
        rows={cats.data.map((c) => [
          c.name,
          c.description,
          <>
            <button onClick={() => set(c.id)}>Edit</button>
            <Action
              className="plain"
              onClick={async () => {
                if (confirm('Delete unused category?')) {
                  await api('categories/' + c.id, 'DELETE')
                  set('')
                  cats.refresh()
                }
              }}
            >
              Delete
            </Action>
          </>,
        ])}
      />
    </details>
  )
}
function Label({ p, refresh }) {
  const load = useLoad(p.qr_value ? 'products/' + p.id + '/label' : null)
  const [url, set] = useState()
  useEffect(() => {
    if (load.data) {
      const src = URL.createObjectURL(load.data)
      set(src)
      return () => URL.revokeObjectURL(src)
    }
  }, [load.data])
  async function change() {
    if (p.qr_value && !confirm('Deactivate this label? Existing copies will stop working.')) return
    await api('products/' + p.id + '/qr', p.qr_value ? 'DELETE' : 'POST')
    refresh()
  }
  return (
    <div className="panel">
      <h3>QR label · {p.sku}</h3>
      {p.qr_value && (
        <>
          {url ? (
            <>
              <img className="qr" src={url} alt="Product QR" />
              <a className="btn" href={url} download={p.sku + '.svg'}>
                Download SVG
              </a>
            </>
          ) : (
            <Wait load={load} />
          )}
          <code>{p.qr_value}</code>
        </>
      )}
      <Action className="line" onClick={change}>
        {p.qr_value ? 'Deactivate QR' : 'Issue new QR'}
      </Action>
    </div>
  )
}
async function upload(path, file, method = 'POST') {
  if (file.size > 5242880) throw Error('Choose a photo up to 5 MB.')
  const data = new FormData()
  data.append('file', file)
  return api(path, method, data)
}
function Images({ p }) {
  const load = useLoad('products/' + p.id)
  const { refresh } = useShop()
  const reload = () => {
    load.refresh()
    return refresh()
  }
  if (!load.data) return <Wait load={load} />
  return (
    <div className="panel">
      <h3>Product photos</h3>
      <p>JPEG, PNG or WebP · up to 5 MB</p>
      <Form
        save={async (d, f) => {
          await upload('products/' + p.id + '/images', d.file)
          f.reset()
          await reload()
        }}
      >
        <Field label="Choose image" name="file" type="file" accept="image/png,image/jpeg,image/webp" />
        <button>Upload image</button>
      </Form>
      {load.data.images.map((i) => (
        <div key={i.id} className="item">
          <img className="thumb" alt="Uploaded product" src={imageURL(i.url)} />
          <Form
            save={async (d, f) => {
              await api('images/' + i.id, 'PATCH', { display_order: +d.position })
              if (d.file.size) await upload('images/' + i.id, d.file, 'PUT')
              f.reset()
              await reload()
            }}
          >
            <Field
              label="Replacement (optional)"
              optional
              name="file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
            />
            <Num
              name="position"
              label="Display order"
              step="1"
              max="1000"
              value={i.display_order}
              key={i.display_order}
            />
            <button>Update image</button>
            <Action
              className="plain"
              onClick={async () => {
                if (confirm('Delete this photo?')) {
                  await api('images/' + i.id, 'DELETE')
                  await reload()
                }
              }}
            >
              Delete
            </Action>
          </Form>
        </div>
      ))}
    </div>
  )
}
function Editor({ p, cats, choose, reload }) {
  const { say } = useShop()
  const editing = !!p.id
  async function save(d) {
    const body = {
      ...d,
      category_id: +d.category_id,
      online_price: +d.online_price,
      cost_price: +d.cost_price,
      bargaining_flag: !!d.bargaining_flag,
    }
    if (!body.description) delete body.description
    if (!editing) body.opening = +d.opening
    const result = await api(editing ? 'products/' + p.id : 'products', editing ? 'PATCH' : 'POST', body)
    reload()
    choose(result.id)
    say('Product saved')
  }
  return (
    <>
      <button className="plain" onClick={() => choose(null)}>
        ← All products
      </button>
      <div className="split start">
        <Form className="panel" save={save}>
          <h3>{editing ? p.sku : 'New product'}</h3>
          <Field name="name" label="Product name" value={p.name} />
          <Field name="description" label="Description" optional maxLength={800} value={p.description} />
          <div className="fields">
            <Field
              label="Category"
              name="category_id"
              options={cats}
              value={p.category_id ?? cats[0]?.id}
            />
            {Object.entries({
              design_code: 'Design code',
              sku: 'SKU',
              size: 'Size',
              colour: 'Colour',
            }).map(([k, v]) => (
              <Field key={k} label={v} name={k} value={p[k]} />
            ))}
            <Num label="Cost (PKR)" name="cost_price" value={p.cost_price} />
            <Num label="Online price (PKR)" name="online_price" value={p.online_price} />
            {!editing && <Num step="1" max="10000000" label="Opening stock" name="opening" />}
          </div>
          <label className="check">
            <input type="checkbox" name="bargaining_flag" defaultChecked={p.bargaining_flag} />
            Allow bargaining
          </label>
          <button className="primary" disabled={!cats.length}>
            Save product
          </button>
          {editing && (
            <Action
              className="line"
              onClick={async () => {
                if (confirm(p.active ? 'Archive this product?' : 'Publish this product again?')) {
                  await api(
                    'products/' + p.id,
                    p.active ? 'DELETE' : 'PATCH',
                    p.active ? undefined : { active: true },
                  )
                  reload()
                  choose(null)
                }
              }}
            >
              {p.active ? 'Archive' : 'Restore'}
            </Action>
          )}
        </Form>
        {editing && p.active ? (
          <div>
            <Label key={p.qr_value} p={p} refresh={reload} />
            <Images p={p} />
          </div>
        ) : (
          <p>
            {editing
              ? 'Restore to manage labels and images.'
              : 'Save the variant to generate a QR and upload images.'}
          </p>
        )}
      </div>
    </>
  )
}
function Stock({ p, reload, back }) {
  const history = useLoad('inventory/' + p.id)
  return (
    <div>
      <button className="plain" onClick={back}>
        ← All stock
      </button>
      <h2>
        {p.sku} · {p.quantity} units
      </h2>
      <Form
        className="panel"
        save={async (d, f) => {
          if (!+d.delta) throw Error('Enter a nonzero change.')
          await api('inventory/' + p.id, 'POST', { delta: +d.delta, reason: d.reason })
          f.reset()
          reload()
          history.refresh()
        }}
      >
        <div className="fields">
          <Field type="number" step="1" label="Change (+ add, − remove)" name="delta" />
          <Field name="reason" label="Reason" />
        </div>
        <button>Adjust stock</button>
      </Form>
      {history.data ? (
        <Grid
          heads={['When', 'Type', 'Change', 'Staff', 'Reason']}
          rows={history.data.map((r) => [date(r.created_at), r.kind, r.delta, r.user_id, r.reason])}
        />
      ) : (
        <Wait load={history} />
      )}
    </div>
  )
}
export function Products({ stock = false }) {
  const inv = useLoad('inventory'),
    cats = useLoad('categories')
  const [id, choose] = useState(null),
    [q, query] = useState(''),
    [filter, set] = useState('Active')
  const { refresh, run } = useShop()
  function reload() {
    inv.refresh()
    run(refresh)
  }
  if (!inv.data || !cats.data) return <Wait load={!inv.data ? inv : cats} />
  const p = inv.data.find((r) => r.id === id)
  if (p && stock) return <Stock p={p} reload={reload} back={() => choose(null)} />
  if (p || id === 'new')
    return <Editor key={id} p={p || {}} cats={cats.data} choose={choose} reload={reload} />
  const list = inv.data.filter(
    (r) =>
      (r.sku + ' ' + r.name + ' ' + r.colour + ' ' + r.design_code)
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (filter === 'Archived'
        ? !r.active
        : r.active && (filter === 'Active' || (filter === 'Low stock' ? r.low_stock : !r.quantity))),
  )
  return (
    <>
      {!stock && <Categories cats={cats} />}
      <div className="row">
        <input
          className="find"
          placeholder="Search designs"
          aria-label="Search designs"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        <select aria-label="Stock filter" value={filter} onChange={(e) => set(e.target.value)}>
          {['Active', 'Low stock', 'Sold out', 'Archived'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {stock ? (
          <button
            disabled={!list.length}
            onClick={() =>
              exportCSV(
                'stock',
                list.map(({ sku, name, colour, size, quantity }) => ({
                  sku,
                  name,
                  colour,
                  size,
                  quantity,
                })),
              )
            }
          >
            Export CSV
          </button>
        ) : (
          <button className="primary" onClick={() => choose('new')} disabled={!cats.data.length}>
            Add product
          </button>
        )}
      </div>
      <Grid
        heads={['SKU', 'Design', 'Variant', 'Reference', 'Qty', 'Action']}
        rows={list.map((r) => [
          r.sku,
          r.name,
          r.colour + ' / ' + r.size,
          money(r.online_price),
          r.low_stock ? <b className="warning">{r.quantity} low</b> : r.quantity,
          <button onClick={() => choose(r.id)}>{stock ? 'Stock history' : 'Edit & QR'}</button>,
        ])}
      />
    </>
  )
}
export function Inventory() {
  return <Products stock />
}

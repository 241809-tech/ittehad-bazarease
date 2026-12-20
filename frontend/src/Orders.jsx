import React, { useState } from 'react'
import { useLoad, useShop, Form, Action, Field, Num, Grid, Status, Wait } from './shared'
import { api, sendOnce } from './api'
import { nextStep, date, money } from './logic'
import { Receipt } from './Counter'
function Void({ id, reload, paid }) {
  return (
    <details className="panel">
      <summary>Void sale</summary>
      <p>This cancels any linked order and restores all units. Return funds first.</p>
      <Form
        save={async (d) => {
          if (!d.refund_evidence) delete d.refund_evidence
          if (confirm('Void the entire sale and restore stock?')) {
            await api('sales/' + id + '/void', 'POST', d)
            reload()
          }
        }}
      >
        <Field name="reason" label="Reason for void" />
        <Field name="refund_evidence" label="Refund evidence" optional={!paid} />
        <button>Confirm full void</button>
      </Form>
    </details>
  )
}
function Order({ id, update }) {
  const path = 'orders/' + id
  const order = useLoad(path),
    payments = useLoad(path + '/payments')
  const { say } = useShop()
  function reload() {
    order.refresh()
    payments.refresh()
    update()
    say('Order updated')
  }
  if (!order.data || !payments.data) return <Wait load={!order.data ? order : payments} />
  const o = order.data,
    b = payments.data.balance,
    next = nextStep(o),
    editable = ['Pending', 'Confirmed', 'Ready'].includes(o.status)
  async function advance(status) {
    if (
      !confirm(
        status === 'Completed'
          ? 'Confirm full payment and physical handover?'
          : 'Change order #' + id + ' to ' + status + '?',
      )
    )
      return
    const accept = status === 'Confirmed'
    await api(
      path + (accept ? '/confirm' : '/status'),
      'POST',
      accept ? undefined : { status, handover: status === 'Completed' },
    )
    reload()
  }
  return (
    <>
      <div className="row">
        <h2>Order #{id}</h2>
        <Status>{o.status}</Status>
        <strong>{o.delivery_method}</strong>
        {date(o.created_at)}
      </div>
      <div className="panel">
        <h3>
          {o.customer.name} · {o.customer.phone}
        </h3>
        {o.delivery && (
          <p>
            {o.delivery.address} · {o.delivery.delivery_notes} ({o.delivery.status})
          </p>
        )}
        <Grid
          heads={['SKU', 'Item', 'Qty', 'Price']}
          rows={o.items.map((i) => [i.sku, i.name, i.quantity, money(i.unit_price)])}
        />
        <h3>
          Total {money(o.total)} · Due {money(b.outstanding)}
        </h3>
        {next && (
          <Action
            className="primary"
            disabled={next === 'Completed' && !b.covered}
            onClick={() => advance(next)}
          >
            {
              {
                Confirmed: 'Confirm order',
                Ready: 'Mark ready',
                Dispatched: 'Dispatch',
                Completed: 'Complete handover',
              }[next]
            }
          </Action>
        )}
        {o.status === 'Pending' && (
          <Action className="line" onClick={() => advance('Cancelled')}>
            Cancel order
          </Action>
        )}
        {editable && o.delivery && (
          <details>
            <summary>Correct delivery</summary>
            <Form
              save={async (d) => {
                if (!d.delivery_notes) delete d.delivery_notes
                await api(path + '/delivery', 'PATCH', d)
                reload()
              }}
            >
              <Field name="address" minLength={5} label="Address" value={o.delivery.address} />
              <Field name="delivery_notes" optional label="Notes" value={o.delivery.delivery_notes} />
              <button>Update address</button>
            </Form>
          </details>
        )}
      </div>
      <div className="panel">
        <h3>Payments · {b.payment_status}</h3>
        <p>Requested method · {o.payment_preference}</p>
        {+b.outstanding > 0 && (
          <Form
            key={b.outstanding}
            save={async (d, f) => {
              await sendOnce(path + '/payments', { ...d, amount: +d.amount })
              f.reset()
              reload()
            }}
          >
            <div className="fields">
              <Field
                label="Payment method"
                name="method"
                options={['Cash', 'Manual']}
                value={o.payment_preference}
              />
              <Field label="Result" name="status" options={['Successful', 'Failed']} />
              <Num name="amount" label="Amount" min="0.01" max={b.outstanding} value={b.outstanding} />
              <Field name="reference" label="Receipt reference" />
            </div>
            <button>Record payment</button>
          </Form>
        )}
        <Grid
          heads={['Date', 'Method', 'Amount', 'Status', 'Ref']}
          rows={payments.data.history.map((r) => [
            date(r.created_at),
            r.method,
            money(r.amount),
            r.status,
            r.reference || r.id,
          ])}
        />
      </div>
      {editable && o.sale && <Void id={o.sale.id} paid={+b.paid > 0} reload={reload} />}
    </>
  )
}
function Sale({ id, update, row }) {
  const load = useLoad('sales/' + id)
  if (!load.data || !row) return <Wait load={load} />
  const s = load.data,
    reload = () => {
      load.refresh()
      update()
    }
  return (
    <>
      <Receipt sale={s} onHandover={reload} />
      {row.voided_at && (
        <div className="panel">
          Voided by staff #{row.voided_by} on {date(row.voided_at)} · {row.void_reason} ·{' '}
          {row.refund_evidence}
        </div>
      )}
      {s.status === 'Confirmed' && !s.fulfilled_at && !s.order_id && (
        <Void id={id} paid={+s.payment.paid > 0} reload={reload} />
      )}
      {s.order_id && <p>Manage fulfilment and eligible voids in Orders → #{s.order_id}.</p>}
    </>
  )
}
export function Orders({ sales = false }) {
  const list = useLoad(sales ? 'sales' : 'orders')
  const [id, set] = useState(),
    [status, filter] = useState('All')
  const { run, refresh } = useShop()
  const update = () => {
    list.refresh()
    run(refresh)
  }
  if (!list.data) return <Wait load={list} />
  if (id)
    return (
      <>
        <button className="plain" onClick={() => set(null)}>
          ← Back to list
        </button>
        {sales ? (
          <Sale id={id} row={list.data.find((r) => r.id === id)} update={update} />
        ) : (
          <Order id={id} update={update} />
        )}
      </>
    )
  return (
    <>
      <div className="row">
        <select aria-label="Filter status" onChange={(e) => filter(e.target.value)} value={status}>
          {['All', ...new Set(list.data.map((o) => o.status))].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <button onClick={update}>Refresh</button>
      </div>
      <Grid
        heads={[
          'Ref',
          'Date',
          sales ? 'Staff' : 'Customer',
          sales ? 'Source' : 'Method',
          'Total',
          'Status',
          'Details',
        ]}
        rows={list.data
          .filter((o) => status === 'All' || o.status === status)
          .map((o) => [
            '#' + o.id,
            date(o.created_at || o.sold_at),
            o.name || o.worker_id,
            o.delivery_method || (o.order_id ? 'Order #' + o.order_id : 'Counter'),
            money(o.total),
            <Status>{o.status}</Status>,
            <button onClick={() => set(o.id)}>Open #{o.id}</button>,
          ])}
      />
    </>
  )
}
export function Sales() {
  return <Orders sales />
}
function Person({ p, workers, back }) {
  const history = useLoad(!workers ? 'customers/' + p.id : null)
  const locked =
    !workers && !history.data?.some((o) => ['Pending', 'Confirmed', 'Ready'].includes(o.status))
  async function save(d) {
    if (!d.password) delete d.password
    if (!d.address) delete d.address
    await api(p.id ? (workers ? 'staff/' : 'customers/') + p.id : 'staff', p.id ? 'PATCH' : 'POST', d)
    back()
  }
  return (
    <>
      <button className="plain" onClick={back}>
        ← Back
      </button>
      <h3>{p.name || 'New worker'}</h3>
      {!locked ? (
        <Form className="panel" save={save}>
          <Field name="name" label="Name" value={p.name} />
          {workers ? (
            <>
              {!p.id && <Field name="email" label="Email" type="email" />}
              <Field
                type="password"
                name="password"
                label={p.id ? 'New password (optional)' : 'Password'}
                optional={!!p.id}
                minLength={10}
                maxLength={72}
                autoComplete="new-password"
              />
              <p>Worker access permits lookup and counter sales only.</p>
            </>
          ) : (
            <>
              <Field label="Phone" name="phone" value={p.phone} />
              <Field optional name="address" label="Contact address" value={p.address} />
            </>
          )}
          <button className="primary">Save details</button>
        </Form>
      ) : (
        <p>Contact changes are permitted until dispatch, cancellation or completion.</p>
      )}
      {!workers &&
        (history.data ? (
          <Grid
            heads={['Order', 'Status', 'Total']}
            rows={history.data.map((o) => [o.id, o.status, money(o.total)])}
          />
        ) : (
          <Wait load={history} />
        ))}
    </>
  )
}
export function People({ workers = false }) {
  const path = workers ? 'staff' : 'customers',
    load = useLoad(path)
  const [p, set] = useState()
  if (!load.data) return <Wait load={load} />
  if (p)
    return (
      <Person
        p={p}
        workers={workers}
        back={() => {
          set(null)
          load.refresh()
        }}
      />
    )
  return (
    <>
      {workers && (
        <button className="primary" onClick={() => set({})}>
          Add worker
        </button>
      )}
      <Grid
        heads={['Name', workers ? 'Email' : 'Phone', 'Access', 'Manage']}
        rows={load.data.map((r) => [
          r.name,
          r.email || r.phone,
          r.active ? r.role || 'Active' : 'Inactive',
          r.role === 'Owner' ? (
            'Protected'
          ) : (
            <>
              <button onClick={() => set(r)}>Details</button>
              <Action
                className="plain"
                onClick={async () => {
                  if (confirm('Change status for ' + r.name + '?')) {
                    await api(path + '/' + r.id, 'PATCH', { active: !r.active })
                    load.refresh()
                  }
                }}
              >
                {r.active ? 'Deactivate' : 'Activate'}
              </Action>
            </>
          ),
        ])}
      />
    </>
  )
}

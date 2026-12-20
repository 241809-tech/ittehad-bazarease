import React, { useState, useRef, useEffect } from 'react'
import Chart from 'chart.js/auto'
import { date, money, exportCSV } from './logic'
import { useLoad, Grid, Action, Form, Field, Wait, Status } from './shared'
import { api } from './api'
function Graph({ days }) {
  const ref = useRef()
  useEffect(() => {
    if (!days.length) return
    const chart = new Chart(ref.current, {
      type: 'bar',
      data: {
        labels: days.map((d) => d.day),
        datasets: [
          {
            data: days.map((d) => +d.revenue),
            label: 'Revenue (PKR)',
            backgroundColor: '#ffc400',
            maxBarThickness: 60,
            borderRadius: 3,
          },
        ],
      },
      options: {
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true }, x: { grid: { display: false } } },
      },
    })
    return () => chart.destroy()
  }, [days])
  return days.length ? (
    <div className="graph">
      <canvas ref={ref} aria-label="Daily revenue in PKR" />
    </div>
  ) : (
    <p>No sales in this period.</p>
  )
}
export default function Reports({ detailed }) {
  const [range, change] = useState('period=monthly')
  const report = useLoad('reports?' + range),
    month = useLoad('reports?period=monthly'),
    today = useLoad('reports'),
    sales = useLoad('sales'),
    orders = useLoad('orders'),
    inv = useLoad('inventory'),
    staff = useLoad('staff'),
    saved = useLoad('reports/snapshots')
  const missing = [report, today, month, sales, orders, inv, staff, saved].find((l) => !l.data)
  if (missing) return <Wait load={missing} />
  const r = report.data,
    stock = inv.data.filter((i) => i.active),
    low = stock.filter((p) => p.low_stock)
  const all =
    sales.data
      .filter((s) => s.status === 'Confirmed')
      .reduce((n, s) => n + Math.round(s.total * 100), 0) / 100
  const stats = {
    'Total revenue': money(all),
    Today: money(today.data.total_sales),
    'This month': money(month.data.total_sales),
    'Pending orders': orders.data.filter((o) => o.status === 'Pending').length,
    'Active products': stock.length,
    'Units in stock': r.stock_now.units,
    'Low stock': low.length,
    'Sold out': r.stock_now.unavailable,
  }
  const period = {
    'Period revenue': money(r.total_sales),
    'Est. gross profit': money(r.estimated_profit),
    'Items sold': r.units_sold,
    Outstanding: money(r.outstanding),
  }
  const metrics = (values) => (
    <div className="stats">
      {Object.entries(values).map(([label, v]) => (
        <div key={label}>
          <span>{label}</span>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  )
  return (
    <>
      {!detailed && metrics(stats)}
      <div className="row">
        {['daily', 'weekly', 'monthly'].map((k) => (
          <button
            className={range === 'period=' + k ? 'primary' : 'line'}
            key={k}
            onClick={() => change('period=' + k)}
          >
            {k}
          </button>
        ))}
      </div>
      <Form
        className="range"
        save={(d) => {
          if (d.to < d.from) throw Error('End date must follow start.')
          change(new URLSearchParams(d).toString())
        }}
        key={range}
      >
        <Field type="date" label="From" name="from" value={r.from} />
        <Field type="date" label="Through" name="to" value={r.to} />
        <button>Apply</button>
      </Form>
      <p>
        {r.from} — {r.to} · Karachi business dates
      </p>
      {metrics(period)}
      <div className="split start">
        <div className="panel">
          <h3>Daily revenue · PKR</h3>
          <Graph days={r.daily} />
        </div>
        <div className="panel">
          <h3>Best sellers</h3>
          <Grid heads={['SKU', 'Units']} rows={r.best_sellers.map((b) => [b.sku, b.units])} />
        </div>
      </div>
      {detailed ? (
        <>
          <Action
            onClick={async () => {
              await api('reports/snapshots?' + range, 'POST')
              saved.refresh()
            }}
          >
            Save snapshot
          </Action>
          <button
            className="line"
            onClick={() =>
              exportCSV('sales-' + r.from, [
                {
                  from: r.from,
                  to: r.to,
                  sales: r.sales,
                  revenue: r.total_sales,
                  units: r.units_sold,
                  cost: r.cost,
                  profit: r.estimated_profit,
                  outstanding: r.outstanding,
                },
              ])
            }
          >
            Export CSV
          </button>
          <h3>Sales by staff</h3>
          <Grid
            heads={['Name', 'Sales', 'Revenue']}
            rows={r.by_staff.map((s) => [
              staff.data.find((u) => u.id === s.worker_id)?.name || s.worker_id,
              s.sales,
              money(s.revenue),
            ])}
          />
          <h3>Order payments</h3>
          <Grid
            heads={['Method', 'Status', 'Amount']}
            rows={r.payments.map((p) => [p.method, p.status, money(p.amount)])}
          />
          <h3>Saved periods</h3>
          <Grid
            heads={['From', 'To', 'Revenue', 'Profit']}
            rows={saved.data.map((s) => [
              String(s.period_start).slice(0, 10),
              String(s.period_end).slice(0, 10),
              money(s.total_sales),
              money(s.estimated_profit),
            ])}
          />
        </>
      ) : (
        <>
          <h3>Recent transactions</h3>
          <Grid
            heads={['Receipt', 'Date', 'Total', 'Status']}
            rows={sales.data
              .slice(0, 5)
              .map((s) => [s.id, date(s.sold_at), money(s.total), <Status>{s.status}</Status>])}
          />
          <h3>Restock soon</h3>
          <Grid
            heads={['SKU', 'Design', 'Remaining']}
            rows={low.map((p) => [p.sku, p.name, p.quantity])}
          />
        </>
      )}
    </>
  )
}

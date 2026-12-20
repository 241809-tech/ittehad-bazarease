export const money = (n) => 'PKR ' + Number(n).toLocaleString('en-PK', { maximumFractionDigits: 2 })
export const total = (rows) =>
  rows.reduce((sum, r) => sum + Math.round(Number(r.unit_price) * 100) * r.quantity, 0) / 100
export const date = (s) =>
  new Date(s).toLocaleString('en-GB', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'medium',
    timeStyle: 'short',
  })
export const nextStep = (o) =>
  ({
    Pending: 'Confirmed',
    Confirmed: 'Ready',
    Ready: o.delivery_method === 'Pickup' ? 'Completed' : 'Dispatched',
    Dispatched: 'Completed',
  })[o.status]
export function filterProducts(rows, q) {
  const term = (q.q || '').trim().toLowerCase()
  const list = rows.filter(
    (p) =>
      [p.name, p.colour, p.design_code, p.sku, p.category, p.size]
        .join(' ')
        .toLowerCase()
        .includes(term) &&
      ['category', 'size', 'colour'].every((k) => !q[k] || q[k] === p[k]) &&
      (!q.stock || (q.stock === 'Available') === p.available) &&
      (!q.min || +p.online_price >= +q.min) &&
      (!q.max || +p.online_price <= +q.max),
  )
  if (q.sort === 'Lowest price') list.sort((a, b) => a.online_price - b.online_price)
  if (q.sort === 'Highest price') list.sort((a, b) => b.online_price - a.online_price)
  if (q.sort === 'Name') list.sort((a, b) => a.name.localeCompare(b.name))
  return list
}
export function addLine(cart, p, n) {
  const old = cart.find((l) => l.id === p.id)
  const qty = (old?.quantity || 0) + n
  if (!Number.isInteger(n) || n <= 0 || qty > p.quantity)
    throw Error('Only ' + p.quantity + ' in stock, including any already selected.')
  if (!old && cart.length >= 50) throw Error('Up to 50 different items per order.')
  return [
    ...cart.filter((l) => l.id !== p.id),
    { id: p.id, quantity: qty, unit_price: old?.unit_price ?? +p.online_price },
  ]
}
export function exportCSV(name, rows) {
  if (!rows.length) return
  const quote = (x) =>
    '"' +
    String(x ?? '')
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"'
  const keys = Object.keys(rows[0])
  const data = [keys, ...rows.map((r) => keys.map((k) => r[k]))]
    .map((row) => row.map(quote).join(','))
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv' }))
  a.download = name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 500)
}

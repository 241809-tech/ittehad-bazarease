import 'reflect-metadata'
import { Database } from './database'
import { hash } from 'bcryptjs'
import { CatalogueService } from './catalogue'
import { SalesService } from './sales'
import { OrderService, PaymentService } from './orders'
import { token, valid } from './common'

async function seed(db: Database) {
  if (process.env.NODE_ENV === 'production') throw Error('Demo seed disabled in production')
  const sql = db.sql
  // Once the demonstration is installed, respect subsequent owner edits, even SKU changes.
  const sample = await sql.one(`select exists(select 1 from sales where request_key='counter:demo-sale-00000001')
    and exists(select 1 from orders where placement_key='demo-order-Delivery-01')
    and exists(select 1 from orders o join payments p on p.order_id=o.id where o.placement_key='demo-order-Pickup-01') as complete`)
  if (sample.complete) return
  for (const role of ['Owner', 'Worker']) {
    const password = process.env[role.toUpperCase() + '_PASSWORD'] || ''
    valid(password.length >= 12 && Buffer.byteLength(password) <= 72, 'Set development passwords in .env')
    await sql.query('insert into staff(name,email,role,password_hash) values($1,$2,$3,$4) on conflict(email) do nothing',
      ['Demo ' + role, role.toLowerCase() + '@example.test', role, await hash(password, 12)])
  }
  const owner = await sql.one("select id,role from staff where email='owner@example.test'")
  const worker = await sql.one("select id,role from staff where email='worker@example.test'")
  const catalogue = new CatalogueService(db)
  const products = []
  for (const [category, name, code, size, colour, price, cost, opening] of [
    ['Lawn', 'Embroidered Lawn Suit', 'IF-1024', 'M', 'Marigold', 5200, 3500, 12],
    ['Lawn', 'Embroidered Lawn Suit', 'IF-1024', 'L', 'Teal', 5400, 3600, 1],
    ['Khaddar', 'Winter Khaddar', 'IF-1120', 'M', 'Olive', 3850, 2400, 0],
    ['Cotton', 'Everyday Kurta', 'IF-1205', 'S', 'White', 2400, 1450, 8]
  ] as const) {
    const cat = await sql.one('insert into categories(name) values($1) on conflict(name) do update set name=excluded.name returning id', [category])
    const sku = code + '-' + size
    const product = await sql.one("select p.*,q.qr_value from products p left join qr_records q on q.product_id=p.id and q.status='Active' where p.sku=$1", [sku])
    products.push(product || await catalogue.create({
      category_id: Number(cat.id), name, design_code: code, size, colour, sku,
      online_price: price, cost_price: cost, bargaining_flag: true, opening
    }, owner))
  }
  const sales = new SalesService(db)
  const orders = new OrderService(db)
  const payments = new PaymentService(db)
  if (!await sql.one("select id from sales where request_key='counter:demo-sale-00000001'"))
    await sales.confirm(worker, {
      request_key: 'demo-sale-00000001', cash_received: true,
      items: [{ product_id: Number(products[0].id), quantity: 2, unit_price: 4800, qr_value: products[0].qr_value }]
    })
  for (const method of ['Delivery', 'Pickup']) {
    const placement_key = 'demo-order-' + method + '-01'
    if (await sql.one('select id from orders where placement_key=$1', [placement_key])) continue
    const order = await orders.place({
      name: 'Sample ' + method, phone: '03000000000', delivery_method: method,
      address: method === 'Delivery' ? 'Demo Street, Kot Addu' : undefined, placement_key,
      items: [{ product_id: Number(products[3].id), quantity: 1, unit_price: 2400 }]
    })
    if (method === 'Pickup') {
      await sales.confirm(owner, undefined, Number(order.id))
      await payments.record(Number(order.id), { method: 'Cash', amount: 2400, status: 'Successful', reference: 'demo-' + token() }, owner)
    }
  }
}
async function run() {
  const db = new Database()
  try {
    await db.connect(process.argv[2] === 'migrate')
    if (process.argv[2] === 'seed') await seed(db)
    console.log(await db.sql.one('select current_database() as database,count(*) as products from products'))
  } finally { await db.onModuleDestroy() }
}
run().catch(e => { console.error(e.code || e.message); process.exitCode = 1 })

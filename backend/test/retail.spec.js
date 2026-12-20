const {fork}=require('node:child_process')
const {randomUUID:key}=require('node:crypto')
const {once}=require('node:events')
const supertest=require('supertest')
const {total}=require('../dist/common')
const {dates}=require('../dist/reports')
const password=key()
const env={...process.env,DATABASE_URL:process.env.TEST_DATABASE_URL||'',DATA_DIR:'./data/test-'+key(),
  DB_MODE:'embedded',SHOP_WHATSAPP:'',OWNER_PASSWORD:password,WORKER_PASSWORD:password,JWT_SECRET:key(),NODE_ENV:'test'}
let child,api,owner,worker,product,one,empty,other,routes
const call=(verb,path,user,body)=> {
  const req=api[verb]('/'+path)
  if(user) req.auth(user,{type:'bearer'})
  return body?req.send(body):req
}
const get=(path,user)=>call('get',path,user)
const post=(path,user,d)=>call('post',path,user,d)
async function sql(text){
  const message=once(child,'message')
  child.send(text)
  const [reply]=await message
  if(reply.error) throw Error(reply.error)
  return reply.result
}
async function login(role){
  const res=await post('auth/login',null,{email:role+'@example.test',password}).expect(201)
  return res.body.access_token
}
async function open(){
  child=fork('./test/host.cjs',[],{env})
  const [{url,routes:mounted}]=await Promise.race([once(child,'message'),once(child,'exit').then(()=>{throw Error('API exited before startup')})])
  routes=mounted
  api=supertest(url)
  owner=await login('owner')
  worker=await login('worker')
  const inventory=(await get('inventory',owner).expect(200)).body
  ;[product,one,empty,other]=inventory
}
async function close(){
  if(child?.connected){
    const end=once(child,'exit')
    child.send('close')
    await end
  }
}
const count=async p=>(await get('products/'+p.id).expect(200)).body.quantity
const line=p=>({product_id:Number(p.id),quantity:1,unit_price:Number(p.online_price)})
const sale=(p=product)=>({request_key:key(),cash_received:true,items:[{...line(p),qr_value:p.qr_value,unit_price:4800}]})
const order=(method='Pickup')=>({placement_key:key(),name:'Test Guest',phone:'03000000000',delivery_method:method,items:[line(product)]})
const place=async d=>(await post('orders',null,d).expect(201)).body
const confirm=id=>post('orders/'+id+'/confirm',owner)
const pay=(id,d)=>post('orders/'+id+'/payments',owner,d)
const advance=(id,status,handover=false)=>post('orders/'+id+'/status',owner,{status,handover})
const voidSale=(id,refund_evidence)=>post('sales/'+id+'/void',owner,{reason:'Test correction',refund_evidence})
beforeAll(open,100000)
afterAll(close)
test('exact merchandise arithmetic and Karachi calendar periods',()=>{
  expect(total([{quantity:3,unit_price:1.01}])).toBe('3.03')
  expect(dates({from:'2024-02-12',period:'monthly'})).toEqual(['2024-02-01','2024-02-29'])
  expect(dates({from:'2026-12-19',period:'weekly'})).toEqual(['2026-12-14','2026-12-20'])
})
test('health confirms PostgreSQL and 15 retail tables exist',async()=>{
  await get('health').expect(200)
  expect((await sql("select count(*)::int n from information_schema.tables where table_schema='public'"))[0].n).toBeGreaterThanOrEqual(16)
})
test('login failures, anonymous access and worker permissions',async()=>{
  await post('auth/login',null,{email:'owner@example.test',password:key()}).expect(401)
  for(const path of ['reports','inventory','staff','orders','customers','sales']){
    await get(path).expect(401)
    await get(path,worker).expect(403)
  }
  await post('inventory/1',worker,{delta:1,reason:'test'}).expect(403)
  await post('orders/1/confirm',worker).expect(403)
})
test('inactive staff and stale sessions are blocked after reactivation',async()=>{
  const id=(await get('auth/me',worker)).body.id
  await call('patch','staff/'+id,owner,{active:false}).expect(200)
  await get('auth/me',worker).expect(401)
  await call('patch','staff/'+id,owner,{active:true}).expect(200)
  await get('auth/me',worker).expect(401)
  worker=await login('worker')
})
test('public catalogue hides costs and supports category, search and stock filters',async()=>{
  const r=await get('products?available=true&q=IF-1024&category='+product.category_id+'&limit=1&sort=price').expect(200)
  expect(r.body).toHaveLength(1)
  expect(r.body[0]).not.toHaveProperty('cost_price')
  expect((await get('shop')).body.maps).toContain('Kot%20Addu')
})
test('opening, unique SKU, corrections, image order and archival',async()=>{
  const category=(await post('categories',owner,{name:key()}).expect(201)).body
  const d={name:'Sample',design_code:key(),sku:key(),category_id:+category.id,size:'XL',colour:'Rust',online_price:40,cost_price:25,bargaining_flag:false,opening:2}
  const p=(await post('products',owner,d).expect(201)).body
  await post('products',owner,d).expect(409)
  await call('delete','categories/'+category.id,owner).expect(409)
  await post('inventory/'+p.id,owner,{delta:-3,reason:'error'}).expect(409)
  await post('inventory/'+p.id,owner,{delta:1,reason:'new'}).expect(201)
  expect((await get('inventory/'+p.id,owner)).body.map(x=>x.kind)).toEqual(['Adjustment','Opening'])
  const upload='products/'+p.id+'/images'
  await post(upload,owner).attach('file',Buffer.from('invalid image file'),'bad.png').expect(400)
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
  const image=(await post(upload,owner).attach('file',png,'tiny.png').expect(201)).body
  await api.get(image.image_url).expect(200)
  await call('patch','images/'+image.id,owner,{display_order:2}).expect(200)
  await call('put','images/'+image.id,owner).attach('file',png,'tiny.png').expect(200)
  await call('delete','images/'+image.id,owner).expect(200)
  await call('patch','products/'+p.id,owner,{name:'Edited'}).expect(200)
  await call('delete','products/'+p.id,owner).expect(200)
  await get('products/'+p.id).expect(404)
  await post('sales',worker,sale(p)).expect(409)
})
test('printable staff QR lookup is read only and protects cost',async()=>{
  const before=await count(product)
  await get('qr/'+product.qr_value).expect(401)
  const scan=await get('qr/'+product.qr_value,worker).expect(200)
  expect(scan.body).not.toHaveProperty('cost_price')
  await get('products/'+product.id+'/label',owner).expect('Content-Type',/svg/).expect(200)
  expect(await count(product)).toBe(before)
})
test('only one QR may be active and retired codes cannot sell',async()=>{
  const path='products/'+other.id+'/qr'
  await post(path,owner).expect(409)
  await call('delete',path,owner).expect(200)
  await post('sales',worker,sale(other)).expect(409)
  await get('qr/'+other.qr_value,worker).expect(404)
  other.qr_value=(await post(path,owner).expect(201)).body.qr_value
})
test('reject invalid prices, quantities and missing cash verification',async()=>{
  for(const patch of [{quantity:0},{unit_price:-1},{unit_price:0.001},{unit_cost:10}]){
    const d=sale()
    Object.assign(d.items[0],patch)
    await post('sales',worker,d).expect(400)
  }
  await post('sales',worker,{...sale(),cash_received:false}).expect(400)
})
test('negotiated sale retries once, snapshots cost and reverses once',async()=>{
  const d=sale()
  const before=await count(product)
  const original=(await get('reports',owner).expect(200)).body
  expect(+original.total_sales).toBe(12000)
  expect(+original.estimated_profit).toBe(3550)
  const [a,b]=await Promise.all([post('sales',worker,d).expect(201),post('sales',worker,d).expect(201)])
  expect(a.body.id).toBe(b.body.id)
  expect(JSON.stringify(a.body)).not.toContain('cost')
  expect(await count(product)).toBe(before-1)
  await call('patch','products/'+product.id,owner,{cost_price:3600}).expect(200)
  const report=(await get('reports',owner)).body
  expect(+report.estimated_profit).toBe(4850)
  expect(+report.total_sales).toBe(16800)
  await voidSale(a.body.id).expect(409)
  await voidSale(a.body.id,'Cash returned').expect(201)
  await voidSale(a.body.id,'Cash returned').expect(201)
  expect(await count(product)).toBe(before)
  expect(+(await get('reports',owner)).body.total_sales).toBe(12000)
})
test('one winner for two simultaneous last-item buyers',async()=>{
  const results=await Promise.all([post('sales',worker,sale(one)),post('sales',owner,sale(one))])
  expect(results.map(x=>x.status).sort()).toEqual([201,409])
  expect(await count(one)).toBe(0)
})
test('failure after line insertion rolls back all inventory, lines and sale',async()=>{
  const d=sale()
  d.items.push(sale(other).items[0])
  const before=await count(product)
  await sql("create function inject_failure() returns trigger language plpgsql as $$ begin raise exception 'Injected failure'; end $$")
  await sql('create trigger test_fail before update on inventory for each row when (old.product_id='+Number(other.id)+') execute function inject_failure()')
  try{await post('sales',worker,d).expect(500)}finally{await sql('drop trigger test_fail on inventory')}
  expect(await count(product)).toBe(before)
  expect(await sql("select id from sales where request_key='counter:"+d.request_key+"'")).toHaveLength(0)
  const r=await post('sales',worker,d).expect(201)
  expect(r.body.items).toHaveLength(2)
  await post('sales/'+r.body.id+'/handover',worker).expect(201)
  await voidSale(r.body.id,'Refunded').expect(409)
})
test('reject missing delivery address, price mismatch and unavailable item',async()=>{
  await post('orders',null,order('Delivery')).expect(400)
  await post('orders',null,{...order(),items:[{...line(product),unit_price:1}]}).expect(409)
  await post('orders',null,{...order(),items:[line(empty)]}).expect(409)
})
test('pending placement replay, tracking privacy and cancellation',async()=>{
  const before=await count(product)
  const d=order()
  const a=await place(d)
  expect((await place(d)).id).toBe(a.id)
  await post('orders',null,{...d,name:'Another customer'}).expect(409)
  expect(await count(product)).toBe(before)
  const tracked=await get('orders/track/'+a.tracking_token).expect(200)
  expect(Object.keys(tracked.body).sort()).toEqual(['delivery_method','id','items','payment_status','status','total','units'])
  expect(tracked.body.payment_status).toBe('NotDue')
  expect(Object.keys(tracked.body.items[0]).sort()).toEqual(['name','quantity','sku','unit_price'])
  await get('orders/track/bad').expect(404)
  await advance(a.id,'Cancelled').expect(201)
  await confirm(a.id).expect(409)
})
test('duplicate acceptance creates one sale and full payment gates pickup',async()=>{
  const {id}=await place(order())
  const before=await count(product)
  const [a,b]=await Promise.all([confirm(id).expect(201),confirm(id).expect(201)])
  expect(a.body.id).toBe(b.body.id)
  expect(await count(product)).toBe(before-1)
  await advance(id,'Completed',true).expect(409)
  await advance(id,'Ready').expect(201)
  await advance(id,'Dispatched').expect(409)
  const payment={reference:key(),amount:5200,method:'Cash',status:'Successful'}
  await pay(id,{...payment,status:'Failed',reference:key()}).expect(201)
  await advance(id,'Completed',true).expect(409)
  await pay(id,{...payment,amount:5300}).expect(409)
  const first=await pay(id,payment).expect(201)
  expect((await pay(id,payment)).body.id).toBe(first.body.id)
  await advance(id,'Completed',false).expect(409)
  await advance(id,'Completed',true).expect(201)
  await voidSale(a.body.id,'test').expect(409)
  expect(await count(product)).toBe(before-1)
})
test('delivery requires dispatch, protects address snapshot and rejects late void',async()=>{
  const {id}=await place({...order('Delivery'),address:'Demo address'})
  const sale=await confirm(id).expect(201)
  const obj=(await get('orders/'+id,owner)).body
  await call('patch','customers/'+obj.customer_id,owner,{address:'Changed address'}).expect(200)
  expect((await get('orders/'+id,owner)).body.delivery.address).toBe('Demo address')
  await advance(id,'Ready').expect(201)
  await advance(id,'Completed',true).expect(409)
  await advance(id,'Dispatched').expect(201)
  await voidSale(sale.body.id).expect(409)
  await pay(id,{method:'Manual',amount:5200,status:'Successful',reference:key()}).expect(201)
  await advance(id,'Completed',true).expect(201)
})
test('paid delivery void requires evidence and cancels delivery',async()=>{
  const before=await count(product)
  const {id}=await place({...order('Delivery'),address:'Test street'})
  const receipt=await confirm(id)
  await pay(id,{method:'Cash',status:'Successful',amount:300,reference:key()}).expect(201)
  await voidSale(receipt.body.id).expect(409)
  await voidSale(receipt.body.id,'Receipt matched').expect(201)
  expect((await get('orders/'+id,owner)).body.delivery.status).toBe('Cancelled')
  expect((await get('orders/'+id+'/payments',owner)).body.history[0].status).toBe('Refunded')
  expect(await count(product)).toBe(before)
})
test('forged payment results do not enable SadaPay',async()=>{
  await post('payments/sadapay',null,{status:'Successful'}).expect(503)
  await post('orders/2/payments',null,{status:'Successful'}).expect(401)
})
test('Karachi midnight uses half-open boundaries and empty dates yield zero',async()=>{
  await sql("update sales set sold_at='2020-01-01 19:00:00+00' where request_key='counter:demo-sale-00000001'")
  const day=async date=>+(await get('reports?from='+date+'&to='+date,owner).expect(200)).body.total_sales
  expect(await day('2020-01-01')).toBe(0)
  expect(await day('2020-01-02')).toBe(9600)
  await get('reports?from=2026-02-31',owner).expect(400)
})
test('all mounted API operations match both Swagger and Postman',async()=>{
  const {paths}=(await get('docs/openapi.json').expect(200)).body
  const documented=Object.entries(paths).flatMap(([path,ops])=>Object.keys(ops).map(m=>m.toUpperCase()+' '+path))
  const postman=JSON.parse(require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../../postman/Ittehad.postman_collection.json'),'utf8')).item.map(({request})=>{
    const path=request.url.replace('{{baseUrl}}','').replace('{{id}}','{id}')
      .replace('{{qr}}','{token}').replace('{{tracking}}','{token}')
    return request.method+' '+path
  })
  expect(routes.length).toBe(49)
  expect(documented.sort()).toEqual(routes.sort())
  expect(postman.sort()).toEqual(routes)
})

test('all 40 protected operations enforce anonymous, inactive, worker and owner access',async()=>{
  const inactive=worker
  const id=(await get('auth/me',worker)).body.id
  await call('patch','staff/'+id,owner,{active:false}).expect(200)
  const {paths}=(await get('docs/openapi.json').expect(200)).body
  const checks=[]
  try{
    for(const [template,ops] of Object.entries(paths)){
      for(const [method,op] of Object.entries(ops)){
        if(!op.security.length) continue
        const path=template.slice(1).replace('{id}','2100000000').replace('{token}','unused')
        const shared=['GET /auth/me','GET /counter/products','GET /qr/{token}','POST /sales','POST /sales/{id}/handover'].includes(method.toUpperCase()+' '+template)
        checks.push({method,path,shared})
        await call(method,path).expect(401)
        await call(method,path,inactive).expect(401)
      }
    }
  }finally{
    await call('patch','staff/'+id,owner,{active:true}).expect(200)
    worker=await login('worker')
  }
  expect(checks).toHaveLength(40)
  // Empty payloads or missing IDs check guard decisions without changing shop data.
  for(const {method,path,shared} of checks){
    const url=path==='reports/snapshots' && method==='post'?path+'?from=bad':path
    const op=await call(method,url,owner)
    expect([200,400,404,409]).toContain(op.status)
    const staff=await call(method,url,worker)
    if(shared) expect([200,400,404,409]).toContain(staff.status)
    else expect(staff.status).toBe(403)
  }
})

test('no debt before acceptance or after cancellation, even for a refunded deposit',async()=>{
  const {id}=await place(order())
  const read=async()=>(await get('orders/'+id+'/payments',owner).expect(200)).body.balance
  expect(+(await read()).outstanding).toBe(0)
  const result=await confirm(id).expect(201)
  expect(result.body.payment.payment_status).toBe('Unpaid')
  const payment={method:'Cash',amount:500,status:'Successful',request_key:key()}
  const first=await pay(id,payment).expect(201)
  expect((await pay(id,payment).expect(201)).body.id).toBe(first.body.id)
  await pay(id,{...payment,amount:300}).expect(409)
  await pay(id,{method:'Cash',amount:22,status:'Successful'}).expect(400)
  const partial=await read()
  expect(+partial.outstanding).toBe(4700)
  expect(partial.payment_status).toBe('Partial')
  await voidSale(result.body.id,'Returned deposit').expect(201)
  const cancelled=await read()
  expect(+cancelled.outstanding).toBe(0)
  expect(+cancelled.refunded).toBe(500)
  expect(cancelled.payment_status).toBe('Refunded')
})

test('pending order stock is rechecked and a retry uses the reviewed price',async()=>{
  const before=await count(product)
  const {id}=await place(order())
  await post('inventory/'+product.id,owner,{delta:-before,reason:'Temporarily unavailable'}).expect(201)
  await confirm(id).expect(409)
  const pending=(await get('orders/'+id,owner)).body
  expect(pending.status).toBe('Pending')
  expect(pending.sale).toBeNull()
  await post('inventory/'+product.id,owner,{delta:before,reason:'Restored'}).expect(201)
  await call('patch','products/'+product.id,owner,{online_price:5500}).expect(200)
  const receipt=(await confirm(id).expect(201)).body
  expect(+receipt.total).toBe(5200)
  await voidSale(receipt.id).expect(201)
  await call('patch','products/'+product.id,owner,{online_price:5200}).expect(200)
  expect(await count(product)).toBe(before)
})

test('owner corrections lock after dispatch, while deactivation preserves history',async()=>{
  const {id}=await place({...order('Delivery'),address:'Demo Address'})
  const customer=(await get('orders/'+id,owner)).body.customer_id
  await call('patch','orders/'+id+'/delivery',owner,{address:'Corrected address'}).expect(200)
  await confirm(id).expect(201)
  await advance(id,'Ready').expect(201)
  await advance(id,'Dispatched').expect(201)
  await call('patch','orders/'+id+'/delivery',owner,{address:'Late edit'}).expect(409)
  await call('patch','customers/'+customer,owner,{name:'Late edit'}).expect(409)
  await call('patch','customers/'+customer,owner,{active:false}).expect(200)
  expect((await get('customers/'+customer,owner)).body[0].id).toBe(id)
})

test('shop enquiry keeps the fallback address and rejects malformed product IDs',async()=>{
  await get('shop?product=abc').expect(400)
  await get('products/0').expect(400)
  const shop=(await get('shop?product=1').expect(200)).body
  expect(shop.address).toContain('Dhoom Chowk')
  expect(shop.whatsapp).toBeNull()
})

test('worker search limits data and the guest preference cannot settle an order',async()=>{
  const rows=(await get('counter/products?q='+product.sku,worker).expect(200)).body
  expect(rows[0].cost_price).toBeUndefined()
  expect(rows[0].qr_value).toBeTruthy()
  const d={...order(),payment_preference:'Manual'}
  const a=await place(d)
  expect((await get('orders/'+a.id,owner)).body.payment_preference).toBe('Manual')
  await post('orders',null,{...d,payment_preference:'Cash'}).expect(409)
  await post('orders',null,{...d,placement_key:key(),payment_status:'Paid'}).expect(400)
  await advance(a.id,'Cancelled').expect(201)
})
test('inventory, SKU edits and order history survive seed and full restart',async()=>{
  const before=await count(product)
  const history=(await get('orders',owner)).body.length
  const sku='EDITED-'+key()
  await call('patch','products/'+product.id,owner,{sku}).expect(200)
  await close()
  await open()
  expect(await count(product)).toBe(before)
  expect(product.sku).toBe(sku)
  expect((await get('orders',owner)).body).toHaveLength(history)
})

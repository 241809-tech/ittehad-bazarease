const {createApp}=require('../dist/main')
const {Database}=require('../dist/database')
const {randomUUID}=require('node:crypto')
const {hash}=require('bcryptjs')
async function run(){
  const url=process.env.TEST_DATABASE_URL
  if(!process.env.CI || !url || !new URL(url).pathname.endsWith('_test')) throw Error('Only run on the isolated CI test database')
  process.env.DATABASE_URL=url
  process.env.JWT_SECRET=randomUUID()
  const app=await createApp()
  try{
    await app.listen(0,'127.0.0.1')
    const db=app.get(Database)
    const tx=db.sql
    const password=randomUUID()
    await tx.query("update staff set password_hash=$1 where id=1",[await hash(password,12)])
    await tx.query(`insert into products(category_id,sku,design_code,name,size,colour,online_price,cost_price,bargaining_flag)
      select 1,'BENCH-'||i,'BENCH-'||i,'Kurta '||i,'M','Blue',2000,1300,true from generate_series(1,1000) i`)
    await tx.query("insert into inventory(product_id,quantity) select id,100 from products where sku like 'BENCH-%'")
    await tx.query("insert into qr_records(product_id,qr_value,status) select id,replace(gen_random_uuid()::text,'-','')||left(md5(id::text),16),'Active' from products where sku like 'BENCH-%'")
    await tx.query(`insert into sales(worker_id,request_key,fingerprint,total,status)
      select 1,'bench:'||i,'fixture',2000000,'Confirmed' from generate_series(1,10) i`)
    await tx.query(`insert into sale_items(sale_id,product_id,sku,name,quantity,unit_price,unit_cost,remaining)
      select s.id,p.id,p.sku,p.name,1,2000,1300,100 from sales s cross join products p
      where s.request_key like 'bench:%' and p.sku like 'BENCH-%'`)
    const products=await tx.query("select p.id,q.qr_value from products p join qr_records q on q.product_id=p.id where p.sku like 'BENCH-%' order by p.id limit 20")
    const base=await app.getUrl()
    const request=async(path,body,token)=>{
      const start=performance.now()
      const r=await fetch(base+path,body?{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)}:{})
      if(!r.ok) throw Error(path+' '+r.status)
      const json=await r.json()
      return {ms:performance.now()-start,json}
    }
    const token=(await request('/auth/login',{email:'owner@example.test',password})).json.access_token
    const reads=[],writes=[]
    await Promise.all(products.map(async p=>{
      for(let i=0;i<10;i++){
        reads.push((await request('/products?limit=20&page='+(i+1))).ms)
        writes.push((await request('/sales',{request_key:randomUUID(),cash_received:true,
          items:[{product_id:+p.id,qr_value:p.qr_value,quantity:1,unit_price:1900}]},token)).ms)
      }
    }))
    const p95=a=>Math.round(a.sort((x,y)=>x-y)[Math.ceil(.95*a.length)-1])
    console.log('20 clients, 200 samples each, p95 ms: catalogue='+p95(reads)+', sale='+p95(writes))
  }finally{await app.close()}
}
run().catch(e=>{console.error(e.message);process.exitCode=1})

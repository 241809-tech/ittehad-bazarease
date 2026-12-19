const {createApp}=require('../dist/main')
const {Database}=require('../dist/database')
const {execFileSync}=require('node:child_process')
async function run(){
  if(process.env.DATABASE_URL && !new URL(process.env.DATABASE_URL).pathname.endsWith('_test')) throw Error('Use a dedicated _test database')
  for(const op of ['migrate','seed']) execFileSync(process.execPath,['dist/cli.js',op],{stdio:'inherit'})
  const app=await createApp()
  await app.listen(0,'127.0.0.1')
  const db=app.get(Database)
  process.on('message',async m=>{
    if(m==='close'){await app.close();process.exit(0)}
    try{process.send({result:await db.sql.query(m)})}catch(e){process.send({error:e.message})}
  })
  const routes=app.getHttpAdapter().getInstance()._router.stack.filter(r=>r.route)
    .map(r=>Object.keys(r.route.methods)[0].toUpperCase()+' '+r.route.path.replace(/:(\w+)/g,(_,k)=>'{'+k+'}'))
  process.send({url:await app.getUrl(),routes})
}
run().catch(e=>{console.error(e.message);process.exit(1)})

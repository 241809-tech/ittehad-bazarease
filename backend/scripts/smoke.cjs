const assert=require('node:assert/strict')
const base='http://127.0.0.1:3100'
async function main(){
  const env=require('node:util').parseEnv(require('node:fs').readFileSync(__dirname+'/../.env','utf8'))
  const login=await fetch(base+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email:'owner@example.test',password:env.OWNER_PASSWORD})})
  assert.equal(login.status,201)
  const headers={authorization:'Bearer '+(await login.json()).access_token}
  const r=await fetch(base+'/reports',{headers})
  assert.equal(Number((await r.json()).total_sales),12000)
  const form=new FormData()
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
  form.append('file',new Blob([png],{type:'image/png'}),'sample.png')
  const image=await fetch(base+'/products/1/images',{method:'POST',headers,body:form})
  assert.equal(image.status,201)
  const stored=await fetch(base+(await image.json()).image_url)
  assert.deepEqual(Buffer.from(await stored.arrayBuffer()),png)
  console.log('Owner login, seeded report and image readback verified')
}
main().catch(e=>{console.error(e.message);process.exitCode=1})

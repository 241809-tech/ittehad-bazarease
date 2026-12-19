const fs=require('fs')
const secret=()=>require('crypto').randomBytes(32).toString('hex')
if(fs.existsSync('.env')) console.log('Using existing backend/.env')
else {
  const env=fs.readFileSync('.env.example','utf8').replace(/GENERATE/g,secret)
  fs.writeFileSync('.env',env,{flag:'wx',mode:0o600})
  console.log('Unique development passwords saved in backend/.env')
}

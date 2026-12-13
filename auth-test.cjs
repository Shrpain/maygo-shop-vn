const fs=require('fs'),{JSDOM}=require('jsdom'),assert=require('node:assert/strict')
async function test(path,method,verify,loginEmail='Test@example.org',destination){
const dom=new JSDOM(fs.readFileSync('public/login.html','utf8'),{url:'https://maygo-shop-vn-cccc-b88e.vercel.app'+path,runScripts:'outside-only'})
const w=dom.window,d=w.document
let sent,code,dest
w.ready=Promise.resolve({db:{auth:{[method]:async v=>{sent=v;return ['signInWithPassword','signUp'].includes(method)?{data:{session:{}}}:{data:{}}},verifyOtp:async v=>{code=v;return {data:{session:{}}}}}},go:p=>dest=p})
w.authLinkError=false
w.fetch=async()=>({ok:true,json:async()=>({directRegistration:true})})
w.eval(fs.readFileSync('public/account.js','utf8'))
await new Promise(r=>setImmediate(r))
async function submit(values){
const f=d.querySelector('form')
for(const [k,v]of Object.entries(values)){
 const input=f.elements.namedItem(k)
 if(input){input.value=v}
}
await f.onsubmit({preventDefault(){}})
}
await submit({email:loginEmail,nickname:'Test',password:'example123',confirm:'example123'})
assert(sent)
if(verify){
 await submit({otp:'123456'})
 assert.equal(code.type,verify)
}
assert.equal(dest,destination||(verify==='recovery'?'/login?password':'/'))
dom.window.close()
}
Promise.all([test('/register','signUp'),test('/login?reset','resetPasswordForEmail','recovery'),test('/login?resend','resend','signup'),test('/login','signInWithPassword'),test('/login','signInWithPassword',null,'admin@admin.com','/admin#users'),test('/login?admin=users','signInWithPassword',null,'test@example.org','/admin#users')]).then(()=>console.log('PASS'))

const fs=require('fs'),{JSDOM}=require('jsdom'),assert=require('node:assert/strict')
async function test(path){
const dom=new JSDOM(fs.readFileSync('public/login.html','utf8'),{url:'https://maygo-shop-vn-cccc-b88e.vercel.app'+path,runScripts:'outside-only'})
const w=dom.window,d=w.document
const limit=async()=>({error:{status:429,code:'over_email_send_rate_limit'}})
w.ready=Promise.resolve({db:{auth:{signUp:limit,resend:limit,resetPasswordForEmail:limit,signInWithPassword:async()=>({error:{code:'email_not_confirmed'}})}}})
w.authLinkError=false
w.fetch=async()=>({ok:true,json:async()=>({directRegistration:true})})
w.eval(fs.readFileSync('public/account.js','utf8'))
await new Promise(r=>setImmediate(r))
const form=d.querySelector('form')
for(const el of form.elements)el.value=el.name==='email'?'test@example.org':'TestValue123'
await form.onsubmit({preventDefault(){}})
if(path==='/login'){
const b=d.querySelector('#resendMail')
await b.onclick()
assert(b.disabled)
}
assert.match(d.querySelector('#error').textContent,/hết lượt gửi email/)
dom.window.close()
}
Promise.all(['/register','/login','/login?resend','/login?reset'].map(test)).then(()=>console.log('429 tests passed'))

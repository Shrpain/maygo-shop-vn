const assert=require('node:assert/strict')
const fs=require('node:fs')
const {JSDOM}=require('jsdom')
const api=require('./api/config')
;(async()=>{
 const original=global.fetch
 process.env.SUPABASE_URL='https://project.example'
 process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_mock'
 try{
  for(const [settings,expected] of [[{disable_signup:false,external:{email:true},mailer_autoconfirm:true},true],[{disable_signup:false,external:{email:true},mailer_autoconfirm:false},false],[{disable_signup:true,external:{email:true},mailer_autoconfirm:true},false]]){
   global.fetch=async()=>Response.json(settings)
   const res={setHeader(){},status(code){this.code=code;return this},json(data){this.data=data}}
   await api({query:{registration:'1'}},res)
   assert.equal(res.code,200);assert.equal(res.data.directRegistration,expected)
  }
 }finally{global.fetch=original}
 const dom=new JSDOM(fs.readFileSync('public/register.html','utf8'),{url:'https://shop.example/register',runScripts:'outside-only'})
 const w=dom.window
 w.ready=Promise.resolve({db:{auth:{signUp:()=>assert.fail('Do not send email when confirmation remains enabled')}}})
 w.authLinkError=false
 w.fetch=async()=>({ok:true,json:async()=>({directRegistration:false})})
 w.eval(fs.readFileSync('public/account.js','utf8'))
 await new Promise(r=>setImmediate(r))
 const f=w.document.querySelector('form')
 for(const [k,v]of Object.entries({email:'test@example.org',nickname:'Test',password:'example123',confirm:'example123'}))f.elements.namedItem(k).value=v
 await f.onsubmit({preventDefault(){}})
 assert.match(w.document.querySelector('#error').textContent,/chưa được bật/)
 dom.window.close()
 console.log('Registration policy tests passed')
})()

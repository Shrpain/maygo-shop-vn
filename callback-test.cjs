const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict')
async function test(type,prior,fail=false){
 const hash=type==='expired'?'error=access_denied':new URLSearchParams({access_token:'test',refresh_token:'fake',expires_in:'3600',token_type:'bearer',type}).toString()
 const w=new JSDOM('<body></body>',{url:'https://shop.example/login#'+hash,runScripts:'outside-only'}).window
 let target
 const user={id:'new',email_confirmed_at:'2026-01-01'}
 Object.assign(w,{Headers,Response,Request,TextEncoder,TextDecoder,AbortController,fetch:async url=>Response.json(url==='/api/config'?{url:'https://example.supabase.co',key:'mock'}:fail?{message:'expired'}:user,{status:fail&&url!=='/api/config'?401:200}),redirect:path=>{target=path}})
 if(prior)w.localStorage.setItem('sb-example-auth-token',JSON.stringify({user:{id:'old'},access_token:'old',refresh_token:'old',expires_at:Date.now()/1000+3600}))
 w.eval(fs.readFileSync('public/supabase.js','utf8'))
 w.eval(fs.readFileSync('public/client.js','utf8').replaceAll('location.replace(','window.redirect(')+';ready.catch(e=>console.log(e.message))')
 await new Promise(r=>setTimeout(r,150))
 console.log(type,prior,target)
 assert.equal(target,fail||type==='expired'?'/login?link_error=1':type==='recovery'?'/login?password':'/')
 if(!fail&&type!=='expired')assert.equal(JSON.parse(w.localStorage.getItem('sb-example-auth-token')).user.id,'new')
 w.close()
}
;(async()=>{await test('signup',false);await test('signup',true);await test('recovery',false);await test('expired',true);await test('signup',true,true)})()

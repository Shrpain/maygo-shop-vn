const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom')
const d=new JSDOM('<main id="content"></main>',{url:'https://shop.example/admin#users',runScripts:'outside-only'})
const w=d.window, root=w.document.querySelector('main')
w.adminViews={}
w.eval(fs.readFileSync('public/admin-users.js','utf8'))
let resolvePending
w.fetch=()=>new Promise(resolve=>{resolvePending=resolve})
const row={id:'demo',email:'test@example.com',name:'Khách thử',orders:0,confirmed:true,admin:false}
const db={rpc:async()=>({data:{rows:[row],total:1}}),auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})}}
;(async()=>{
 const render=w.adminViews.users(root,{db,user:{id:'manager'},notify(){}})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(root.querySelectorAll('tbody tr').length,1)
 assert.equal(root.querySelector('[data-add-customer]').disabled,true)
 assert.equal(root.querySelector('[data-customer-delete]').disabled,true)
 assert.match(root.querySelector('#customer-capability').textContent,/Đang kiểm tra/)
 resolvePending({ok:true,json:async()=>({accountWrites:true})})
 await render
 assert.equal(root.querySelector('[data-add-customer]').disabled,false)
 assert.equal(root.querySelector('[data-customer-delete]').disabled,false)
 assert.equal(root.querySelector('#customer-capability').hidden,true)
 d.window.close()
 console.log('User list loads while permissions are pending; buttons unlock after confirmation')
})()

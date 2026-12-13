const assert=require('node:assert/strict')
const {buildHandler}=require('./api/customers')
const config={SUPABASE_URL:'https://service.example',SUPABASE_PUBLISHABLE_KEY:'public-test',MAYGO_CUSTOMER_ADMIN_KEY:'private-test'}
const id='12345678-1111-2222-3333-123456789abc'
let actions=[]
function client(url,key){
 if(key==='public-test')return {rpc:async(fn,args)=>{actions.push([fn,args]);return {data:fn==='maygo_admin_customer'?args.p_id===id:true}}}
 assert.equal(key,'private-test')
 return {auth:{admin:{createUser:async o=>{actions.push(['create',o.email,o.email_confirm]);return {data:{user:{id}}}},deleteUser:async(key,soft)=>{actions.push(['delete',key,soft]);return {}}}}}
}
async function call(handler,method,body,extra={}){
 const res={setHeader(){},status(s){this.code=s;return this},json(x){this.payload=x;return this}}
 return handler({method,body,headers:{host:'shop.example',origin:'https://shop.example','content-type':'application/json',authorization:'Bearer a.b.c',...extra}},res)
}
;(async()=>{
 const handler=buildHandler(client,config)
 assert.equal((await call(handler,'POST',{}, {origin:'https://foreign.example'})).code,403)
 assert.equal((await call(handler,'POST',{email:'buyer@example.com',name:'Khách',password:'temporary-password'})).code,201)
 assert.equal((await call(handler,'DELETE',{id,confirm:'no'})).code,400)
 assert.equal((await call(handler,'DELETE',{id,confirm:'XÓA'})).code,200)
 assert.equal((await call(handler,'DELETE',{id:'12345678-1111-2222-3333-123456789abd',confirm:'XÓA'})).code,403)
 assert.equal((await call(buildHandler(()=>({rpc:async()=>({error:true})}),config),'POST',{})).code,403)
 assert.equal((await call(buildHandler(client,{...config,MAYGO_CUSTOMER_ADMIN_KEY:undefined}),'POST',{})).code,503)
 assert.equal(actions.filter(a=>a[0]==='delete').length,1)
 assert(actions.some(x=>x[0]==='delete'&&x[2]===true))
 assert(actions.some(x=>x[0]==='maygo_admin_customer'&&x[1].p_require_no_orders===true))
 console.log('Admin customer checks passed')
})()

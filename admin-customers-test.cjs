const assert=require('node:assert/strict')
const {buildHandler}=require('./api/customers')
const adminId='12345678-1111-2222-3333-123456789abc',customerId='12345678-1111-2222-3333-123456789abd'
const env={url:'https://backend.example',anon:'public-key',service:'server-secret'}
const valid={name:'Khách thử',email:'buyer@example.com',password:'a-temp-password'}
const mutations=[]
let blocked=false
function client(url,key,opts){
 assert.equal(url,env.url)
 if(key===env.anon){
  const token=opts.global.headers.Authorization
  return {auth:{getUser:async()=>({data:{user:token.endsWith('invalid')?null:{id:adminId}}})},rpc:async(name,args)=>{
    assert.equal(name,'maygo_admin_customer')
    if(token.endsWith('customer'))return {data:null,error:{code:'42501'}}
    if(args.p_id===null)return {data:false}
    assert.equal(args.p_require_no_orders,true)
    return {data:args.p_id===customerId&&!blocked}
  }}
 }
 assert.equal(key,env.service)
 return {auth:{admin:{
  createUser:async p=>{mutations.push({op:'create',p});return {data:{user:{id:customerId}}}},
  deleteUser:async(id,soft)=>{mutations.push({op:'delete',id,soft});return {}}
 }}}
}
function request(method,body,token){
 const headers={'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})}
 return new Request('https://backend.example/functions/v1/maygo-customers',{method,headers,...(body?{body:JSON.stringify(body)}:{})})
}
function via(proxy,method,body,extras={}){
 const res={setHeader(){},status(n){this.code=n;return this},json(value){this.value=value;return this}}
 return proxy({method,body,query:{capability:'1'},headers:{host:'shop.example',origin:'https://shop.example','content-type':'application/json',authorization:'Bearer admin',...extras}},res)
}
;(async()=>{
 const {buildCustomerHandler}=await import('./supabase/functions/maygo-customers/handler.mjs')
 const handler=buildCustomerHandler(client,env)
 assert.equal((await handler(request('POST',valid))).status,403)
 assert.equal((await handler(request('POST',valid,'invalid'))).status,403)
 assert.equal((await handler(request('POST',valid,'customer'))).status,403)
 assert.equal((await handler(request('DELETE',{id:adminId,confirm:'XÓA'},'admin'))).status,403)
 assert.equal((await handler(request('DELETE',{id:customerId,confirm:'no'},'admin'))).status,400)
 blocked=true
 assert.equal((await handler(request('DELETE',{id:customerId,confirm:'XÓA'},'admin'))).status,403)
 blocked=false
 assert.equal(mutations.length,0)
 const proxy=buildHandler(async(url,options)=>{
   assert.equal(options.headers.apikey,'public-key')
   assert.equal(options.redirect,'error')
   return handler(new Request(url,options))
 },{SUPABASE_URL:env.url,SUPABASE_PUBLISHABLE_KEY:env.anon})
 assert.equal((await via(proxy,'POST',valid,{origin:'https://outside.example'})).code,403)
 assert.deepEqual((await via(proxy,'GET')).value,{accountWrites:true})
 assert.equal((await via(proxy,'POST',valid)).code,201)
 assert.equal((await via(proxy,'DELETE',{id:customerId,confirm:'XÓA'})).code,200)
 const orders=mutations.map(x=>x.op)
 assert.deepEqual(orders,['create','delete'])
 assert.equal(mutations[0].p.email_confirm,true)
 assert.equal(mutations[1].soft,true)
 console.log('Admin Edge backend: role, invalid JWT, customer denial, protected account, create/delete, and Vercel proxy passed')
})()

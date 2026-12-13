const assert=require('node:assert/strict'),crypto=require('node:crypto'),handler=require('./api/supplier')
const token='tgb_'+crypto.randomBytes(24).toString('hex')
Object.assign(process.env,{MAYGO_CONFIG_KEY:crypto.randomBytes(32).toString('hex'),MAYGO_ADMIN_ID:'test-admin',SUPABASE_URL:'https://local.test',FREESDM_BUYER_KEY:''})
let config={revision:0,sealed:null},admin=true
global.fetch=async(url,init)=>{
 if(url.endsWith('/user'))return Response.json({id:admin?'test-admin':'customer'})
 if(url.endsWith('maygo_supplier_config')){
 const data=JSON.parse(init.body)
 assert(!init.body.includes(token))
 if(data.p_expected!==undefined)config={revision:config.revision+1,sealed:data.p_sealed}
 return Response.json(config)
 }
 assert(url.endsWith('/products'))
 return init.headers['x-buyer-key']===token?Response.json({success:true,products:[{name:'Test',price:{currency:'VND',amount:10},availability:{available:4}}]}):new Response(null,{status:401})
}
async function call(method,body,expected=200){
 const res={setHeader(){},code:200,status(n){this.code=n;return this},json(v){this.result=v}}
 await handler({method,headers:{host:'local.test',origin:'https://local.test',authorization:'Bearer mock','content-type':'application/json'},body,query:{}},res)
 assert.equal(res.code,expected)
 assert(!JSON.stringify(res.result).includes(token))
 assert(!res.result.sealed)
 return res.result
}
;(async()=>{
 admin=false;await call('POST',{revision:0,token},403);admin=true
 await call('POST',{revision:0,token:'invalid'},400)
 assert((await call('POST',{revision:0,token})).configured)
 assert(config.sealed&&!config.sealed.includes(token))
 await call('POST',{revision:1,token:'tgb_'+'z'.repeat(48)},422)
 assert.equal((await call('GET')).products[0].stock,4)
 await call('DELETE',{revision:0},409)
 assert(!(await call('DELETE',{revision:1})).configured)
 console.log('Supplier tests passed')
})()

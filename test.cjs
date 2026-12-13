const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
async function check(id,admin){
 let cb,target
 const session=id?{user:{id},access_token:'mock'}:null
 const db={auth:{getSession:async()=>({data:{session}}),getUser:async()=>({data:{user:{id}}}),onAuthStateChange:f=>cb=f}}
 const ctx={URLSearchParams,location:{hash:'',replace:p=>target=p},window:{supabase:{createClient:()=>db},addEventListener(){}},document:{body:{style:{}}},fetch:async path=>({ok:path==='/api/config'||admin,status:admin?200:403,json:async()=>({admin})})}
 const a=await vm.runInNewContext(fs.readFileSync('public/client.js','utf8')+';ready',ctx)
 assert.equal(await a.isAdmin(),admin)
 cb('SIGNED_IN',{user:{id:'other'}})
 assert.equal(target,'/')
}
Promise.all([check(null,false),check('customer',false),check('admin',true)]).then(()=>console.log('passed'))

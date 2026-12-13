const decrypt=require('../lib/decrypt')
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.method!=='GET')return res.status(405).end()
 const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:apikey,MAYGO_SYNC_KEY:sync,MAYGO_CONFIG_KEY:secret}=process.env
 let step='setup'
 try{
 if(!sync||!secret)throw Error()
 const rpc=async params=>{
 const response=await fetch(url+'/rest/v1/rpc/maygo_sync',{method:'POST',headers:{apikey,'x-maygo-sync':sync,'Content-Type':'application/json'},body:JSON.stringify(params),redirect:'error',signal:AbortSignal.timeout(6000)})
 if(!response.ok)throw Error()
 return response.json()
 }
 step='schedule'
 const config=await rpc({})
 if(config.skip)return res.json({skip:true})
 step='catalog'
 const token=decrypt(config.sealed,Buffer.from(secret,'hex'))
 const response=await fetch('https://api.freesdm.com/api/v2/telegram-buyer/products',{headers:{'x-buyer-key':token},redirect:'error',signal:AbortSignal.timeout(8500)})
 if(!response.ok)throw Error()
 const d=await response.json()
 if(d.success!==true||!Array.isArray(d.products))throw Error()
 step='validate'
 const records=new Map()
 for(const p of d.products){
 const sku=String(p?.productId??'').trim(),title=String(p?.name??'').trim().slice(0,100)
 const amount=Number(p?.price?.amount),qty=Number(p?.availability?.available)
 if(!sku||sku.length>160||!title||/tgb_/i.test(sku+title)||p?.price?.currency!=='VND'||!Number.isInteger(amount)||amount<1||amount>2000000000||!Number.isSafeInteger(qty)||qty<0)continue
 records.set(sku,{sku,title,amount,qty:Math.min(qty,2147483647)})
 }
 if(d.products.length&&!records.size)throw Error()
 step='save'
 const result=await rpc({p_revision:config.revision,p_rows:[...records.values()]})
 return res.json({synced:result.synced,skipped:d.products.length-records.size})
 }catch{return res.status(503).json({error:step})}
}

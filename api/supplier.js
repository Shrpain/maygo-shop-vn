const {randomBytes,createCipheriv,createDecipheriv}=require('node:crypto')
function encrypt(value,key){
 const iv=randomBytes(12)
 const cipher=createCipheriv('aes-256-gcm',key,iv)
 const payload=Buffer.concat([cipher.update(value,'utf8'),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),payload]).toString('base64')
}
function decrypt(value,key){
 const bytes=Buffer.from(value,'base64')
 const cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
 cipher.setAuthTag(bytes.subarray(12,28))
 return Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString('utf8')
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:apikey,MAYGO_CONFIG_KEY:secret,MAYGO_ADMIN_ID:id}=process.env
 const auth={apikey,authorization:req.headers.authorization}
 const fail=(status,message)=>res.status(status).json({message})
 if(!['GET','POST','DELETE'].includes(req.method)||!id||!auth.authorization)return res.status(403).json({})
 const write=req.method!=='GET'
 if(write&&(!req.headers.origin||req.headers.origin!=='https://'+req.headers.host||!req.headers['content-type']?.startsWith('application/json')))return res.status(403).json({})
 async function config(params={}){
 const r=await fetch(url+'/rest/v1/rpc/maygo_supplier_config',{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify(params),redirect:'error',signal:AbortSignal.timeout(5000)})
 if(!r.ok)throw Error(r.status===409?'conflict':'storage')
 return r.json()
 }
 try{
 const user=await fetch(url+'/auth/v1/user',{headers:auth,redirect:'error',signal:AbortSignal.timeout(5000)})
 if(!user.ok)return res.status(403).json({})
 const uid=(await user.json()).id
 const admin=!!uid&&(uid===id||uid===process.env.MAYGO_SECOND_ADMIN_ID)
 if(!write&&req.query.role==='1')return res.json({admin})
 if(!admin)return res.status(403).json({})
 if(!/^[a-f0-9]{64}$/i.test(secret||''))return fail(503,'Thiếu cấu hình mã hóa trên máy chủ.')
 const key=Buffer.from(secret,'hex')
 let cfg=await config()
 const info=()=>({configured:!!cfg.sealed,revision:cfg.revision,updatedAt:cfg.updated_at})
 if(write&&req.body?.revision!==cfg.revision)throw Error('conflict')
 if(req.method==='DELETE'){
 cfg=await config({p_expected:cfg.revision,p_sealed:null})
 return res.json({...info(),products:[]})
 }
 let token
 if(write){
 token=String(req.body?.token||'').trim()
 if(!/^tgb_[a-zA-Z0-9_-]{48}$/.test(token))return fail(400,'Mã phải bắt đầu bằng tgb_ và có thêm 48 ký tự.')
 }else if(cfg.sealed){
 try{token=decrypt(cfg.sealed,key)}catch{return res.json({...info(),message:'Không giải mã được khóa. Hãy thay khóa mới.'})}
 }else token=process.env.FREESDM_BUYER_KEY
 if(!token)return res.json({...info(),products:[]})
 const problem=(status,message)=>res.status(write?status:200).json({...info(),message})
 let r,d
 try{
 r=await fetch('https://api.freesdm.com/api/v2/telegram-buyer/products',{headers:{'x-buyer-key':token},redirect:'error',signal:AbortSignal.timeout(7000)})
 if([401,403].includes(r.status))return problem(422,'FreeSDM từ chối mã. Hãy kiểm tra lại khóa.')
 if(r.status===429)return problem(429,'Hãy thử lại sau '+(Number(r.headers.get('retry-after'))||60)+' giây.')
 if(!r.ok)throw Error()
 d=await r.json()
 if(d.success!==true||!Array.isArray(d.products))throw Error()
 }catch{return problem(502,'Không đọc được kho FreeSDM. Hãy thử lại sau.')}
 const products=d.products.filter(p=>typeof p?.name==='string'&&!p.name.includes(token)&&p.price?.currency==='VND'&&Number.isFinite(p.price.amount)&&Number.isFinite(p.availability?.available)).map(p=>({name:p.name,price:p.price.amount,stock:p.availability.available}))
 if(write)cfg=await config({p_expected:cfg.revision,p_sealed:encrypt(token,key)})
 return res.json({...info(),products,connected:true})
 }catch(e){
 if(e.message==='conflict')return fail(409,'Cấu hình đã thay đổi. Hãy làm mới trang.')
 return fail(503,'Không truy cập được cấu hình. Hãy thử lại.')
 }
}

module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:apikey,FREESDM_BUYER_KEY:key,MAYGO_ADMIN_ID:id}=process.env
 if(req.method!=='GET'||!id||!req.headers.authorization)return res.status(403).json({})
 try{
 const user=await fetch(url+'/auth/v1/user',{headers:{apikey,authorization:req.headers.authorization},redirect:'error',signal:AbortSignal.timeout(5000)})
 if(!user.ok)return res.status(403).json({})
 const uid=(await user.json()).id
 const admin=!!uid&&(uid===id||uid===process.env.MAYGO_SECOND_ADMIN_ID)
 if(req.query.role==='1')return res.json({admin})
 if(!admin)return res.status(403).json({})
 if(!key)return res.status(503).json({message:'Chưa cấu hình khóa FreeSDM.'})
 const r=await fetch('https://api.freesdm.com/api/v2/telegram-buyer/products',{headers:{'x-buyer-key':key},redirect:'error',signal:AbortSignal.timeout(6000)})
 if(r.status===429)return res.status(429).json({message:'Hãy thử lại sau '+(Number(r.headers.get('retry-after'))||60)+' giây.'})
 if(!r.ok)throw Error()
 const d=await r.json()
 if(!d.success||!Array.isArray(d.products))throw Error()
 return res.json({products:d.products.filter(p=>p.price?.currency==='VND'&&Number.isFinite(p.price.amount)&&Number.isFinite(p.availability?.available)).map(p=>({name:String(p.name),price:p.price.amount,stock:p.availability.available}))})
 }catch{return res.status(502).json({message:'Không đọc được danh mục FreeSDM.'})}
}

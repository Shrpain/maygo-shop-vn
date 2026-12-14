module.exports=async(req,res)=>{
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY
 if(!url||!key||!key.startsWith('sb_publishable_'))return res.status(503).json({error:'config'})
 if(req.query.registration){
   res.setHeader('Cache-Control','no-store')
   try{
     const r=await fetch(url+'/auth/v1/settings',{headers:{apikey:key},signal:AbortSignal.timeout(4000)})
     if(!r.ok)return res.status(503).json({directRegistration:false})
     const settings=await r.json()
     return res.status(200).json({directRegistration:settings.disable_signup===false&&settings.external?.email===true&&settings.mailer_autoconfirm===true})
   }catch{return res.status(503).json({directRegistration:false})}
 }
 if(req.query.health){
 const r=await fetch(url+'/auth/v1/settings',{headers:{apikey:key}})
 return res.status(r.ok?200:503).json({connected:r.ok})
 }
 res.json({url,key})
}

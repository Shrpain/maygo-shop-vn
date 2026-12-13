module.exports=async(req,res)=>{
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY
 if(!url||!key||!key.startsWith('sb_publishable_'))return res.status(503).json({error:'config'})
 if(req.query.health){
 const r=await fetch(url+'/auth/v1/settings',{headers:{apikey:key}})
 return res.status(r.ok?200:503).json({connected:r.ok})
 }
 res.json({url,key})
}

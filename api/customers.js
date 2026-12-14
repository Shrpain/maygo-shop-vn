function buildHandler(send=fetch,env=process.env){
 return async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  const fail=(status,message)=>res.status(status).json({message})
  const capability=req.method==='GET'&&req.query?.capability==='1'
  if(!capability&&!['POST','DELETE'].includes(req.method))return fail(405,'Phương thức không hợp lệ.')
  const token=req.headers.authorization
  if((!capability&&(req.headers.origin!=='https://'+req.headers.host||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')))||
     !/^Bearer [\w.-]+$/i.test(token||'')||token.length>8200)return fail(403,'Không có quyền.')
  const url=env.SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY
  if(!url||!key)return fail(503,'Chưa cấu hình Supabase.')
  const body=capability?undefined:JSON.stringify(req.body??{})
  if(body&&body.length>3200)return fail(413,'Nội dung quá dài.')
  try{
   const r=await send(url.replace(/\/$/,'')+'/functions/v1/maygo-customers',{
     method:req.method,headers:{Authorization:token,apikey:key,'Content-Type':'application/json'},
     body,redirect:'error',signal:AbortSignal.timeout(10000)
   })
   if(r.status===401||r.status===403&&r.headers.get('content-type')?.includes('text/html'))return fail(403,'Không có quyền.')
   if(![200,201,400,403,405,409,413,502,503].includes(r.status))return fail(502,'Backend tài khoản chưa sẵn sàng.')
   const output=await r.json()
   if(!r.ok)return fail(r.status,typeof output.message==='string'?output.message:'Chưa hoàn tất thao tác.')
   return res.status(r.status).json(capability?{accountWrites:output.accountWrites===true}:{ok:output.ok===true})
  }catch{return fail(502,'Chưa kết nối được hệ thống tài khoản.')}
 }
}
module.exports=buildHandler()
module.exports.buildHandler=buildHandler

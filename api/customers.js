const {createClient}=require('@supabase/supabase-js')
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
function buildHandler(makeClient=createClient,env=process.env){
 return async function handler(req,res){
   res.setHeader('Cache-Control','private, no-store')
   const fail=(status,message)=>res.status(status).json({message})
   const capability=req.method==='GET'&&req.query?.capability==='1'
   if(!capability&&!['POST','DELETE'].includes(req.method))return fail(405,'Phương thức không hợp lệ.')
   const origin='https://'+req.headers.host
   const token=req.headers.authorization
   if((!capability&&(req.headers.origin!==origin||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')))||!/^Bearer [\w.-]+$/i.test(token||''))return fail(403,'Không có quyền.')
   const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,MAYGO_CUSTOMER_ADMIN_KEY:adminKey}=env
   if(!url||!key)return fail(503,'Chưa cấu hình đăng nhập.')
   const auth={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
   try{
     const asUser=makeClient(url,key,{auth,global:{headers:{Authorization:token}}})
     const permitted=await asUser.rpc(req.method==='DELETE'?'maygo_admin_customer':'maygo_overview',req.method==='DELETE'?{p_id:uuid.test(req.body?.id??'')?req.body.id:null,p_require_no_orders:true}:undefined)
     if(permitted.error||!permitted.data)return fail(403,'Không có quyền, tài khoản được bảo vệ hoặc khách còn đơn mẫu.')
     if(capability)return res.status(200).json({accountWrites:!!adminKey})
     if(!adminKey)return fail(503,'Chưa bật quản lý tài khoản trong cấu hình máy chủ.')
     const admin=makeClient(url,adminKey,{auth}).auth.admin
     if(req.method==='DELETE'){
       if(!uuid.test(req.body?.id??'')||req.body.confirm!=='XÓA')return fail(400,'Hãy xác nhận xóa tài khoản.')
       const {error}=await admin.deleteUser(req.body.id,true)
       if(error)return fail(409,'Chưa xóa được tài khoản.')
       return res.status(200).json({ok:true})
     }
     const email=typeof req.body?.email==='string'?req.body.email.trim().toLowerCase():''
     const name=typeof req.body?.name==='string'?req.body.name.trim():''
     const password=typeof req.body?.password==='string'?req.body.password:''
     if(email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!name||name.length>50||password.length<12||password.length>128)return fail(400,'Kiểm tra tên, email và mật khẩu tạm (ít nhất 12 ký tự).')
     const {data,error}=await admin.createUser({email,password,email_confirm:true,user_metadata:{name}})
     if(error||!data?.user?.id)return fail(409,'Không tạo được. Kiểm tra email đã tồn tại hay chưa.')
     return res.status(201).json({ok:true})
   }catch{return fail(502,'Chưa kết nối được hệ thống tài khoản.')}
 }
}
module.exports=buildHandler()
module.exports.buildHandler=buildHandler

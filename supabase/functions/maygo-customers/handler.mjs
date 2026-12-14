const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(status,message)=>reply(status,{message})
const blocked=()=>fail(403,'Không có quyền hoặc tài khoản được bảo vệ.')
const prefs={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}

export function buildCustomerHandler(createClient, env){
 return async function run(request){
  if(!['GET','POST','DELETE'].includes(request.method))return fail(405,'Phương thức không hợp lệ.')
  const token=request.headers.get('authorization')?.match(/^Bearer ([\w.-]+)$/i)?.[1]
  if(!token||token.length>8192)return blocked()
  const write=request.method!=='GET'
  if(write&&!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return fail(400,'Yêu cầu không hợp lệ.')
  // Built-in Edge Function environment. Never forward this key to the webshop.
  const {url,anon,service}=env
  if(!url||!anon)return fail(503,'Backend tài khoản chưa sẵn sàng.')
  try{
   const asUser=createClient(url,anon,{auth:prefs,global:{headers:{Authorization:'Bearer '+token}}})
   const self=await asUser.auth.getUser(token)
   if(self.error||!self.data?.user?.id)return blocked()
   // SQL checks the real JWT subject against maygo_private.managers.
   // A NULL target returns false for admins and raises 42501 for other roles.
   const role=await asUser.rpc('maygo_admin_customer',{p_id:null,p_require_no_orders:false})
   if(role.error||role.data!==false)return blocked()
   if(!write)return reply(200,{accountWrites:!!service})
   if(!service)return fail(503,'Backend tài khoản chưa sẵn sàng.')
   const raw=await request.text()
   if(raw.length>3200)return fail(413,'Nội dung quá dài.')
   let body
   try{body=JSON.parse(raw)}catch{return fail(400,'Yêu cầu không hợp lệ.')}
   if(!body||Array.isArray(body)||typeof body!=='object')return fail(400,'Yêu cầu không hợp lệ.')
   if(request.method==='DELETE'){
    const id=body.id
    if(typeof id!=='string'||!uuid.test(id)||body.confirm!=='XÓA')return fail(400,'Hãy xác nhận xóa tài khoản.')
    if(id.toLowerCase()===self.data.user.id.toLowerCase())return blocked()
    const safe=await asUser.rpc('maygo_admin_customer',{p_id:id,p_require_no_orders:true})
    if(safe.error||safe.data!==true)return fail(403,'Không xóa được admin, tài khoản không tồn tại hoặc khách còn đơn mẫu.')
    const admin=createClient(url,service,{auth:prefs}).auth.admin
    const {error}=await admin.deleteUser(id,true)
    if(error)return fail(409,'Chưa xóa được tài khoản.')
    return reply(200,{ok:true})
   }
   const email=typeof body.email==='string'?body.email.trim().toLowerCase():''
   const name=typeof body.name==='string'?body.name.trim():''
   const password=typeof body.password==='string'?body.password:''
   if(email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!name||name.length>50||password.length<12||password.length>128)
     return fail(400,'Kiểm tra tên, email và mật khẩu tạm (ít nhất 12 ký tự).')
   const admin=createClient(url,service,{auth:prefs}).auth.admin
   const {data,error}=await admin.createUser({email,password,email_confirm:true,user_metadata:{name}})
   if(error||!data?.user?.id)return fail(409,'Không tạo được. Kiểm tra email đã tồn tại hay chưa.')
   return reply(201,{ok:true})
  }catch{return fail(502,'Chưa kết nối được hệ thống tài khoản.')}
 }
}

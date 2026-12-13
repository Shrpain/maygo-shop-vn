
const reg=location.pathname==='/register',panel=document.querySelector('#panel'),note=document.querySelector('#error')
document.querySelectorAll('nav a')[+reg].setAttribute('aria-current','page')
const nav=document.querySelector('nav')
const redirectTo='https://maygo-shop-vn-cccc-b88e.vercel.app/login'
const passwordField='<label>Mật khẩu<input type="password" name="password" required minlength="8" placeholder="Tối thiểu 8 ký tự" autocomplete="new-password"></label>'
const confirmField='<label>Nhập lại mật khẩu<input type="password" name="confirm" required autocomplete="new-password"></label>'
function bind(action){
 const form=panel.querySelector('form')
 form.onsubmit=async e=>{
 e.preventDefault()
 note.textContent=''
 if(form.elements.confirm&&form.elements.password.value!==form.elements.confirm.value){note.textContent='Mật khẩu nhập lại chưa khớp.';return}
 const b=form.querySelector('button')
 b.disabled=true
 try{await action(form)}catch{note.textContent='Không thể hoàn tất. Kiểm tra kết nối và thử lại.'}finally{b.disabled=false}
 }
}
ready.then(async({db,user,isAdmin,go})=>{
 if(authLinkError){
 panel.innerHTML='<h1>Liên kết không còn hiệu lực</h1><p>Liên kết có thể đã được dùng hoặc đã hết hạn. Nếu bạn đã xác nhận trước đó, hãy đăng nhập.</p><a class="primary" href="/login">Đăng nhập</a><a href="/login?resend">Gửi lại email xác nhận</a><br><a href="/login?reset">Yêu cầu đặt lại mật khẩu</a>'
 return
 }
 if(user){
 if(['?welcome=1','?confirmed=1'].includes(location.search)){go('/');return}
 nav.hidden=true
 nav.style.display='none'
 if(recoveryLink||location.search==='?password'){
 panel.innerHTML='<h1>Đổi mật khẩu</h1><form>'+passwordField+confirmField+'<button class="primary">Lưu mật khẩu mới</button></form><a href="/account">Về hồ sơ</a>'
 bind(async f=>{
 const {error}=await db.auth.updateUser({password:f.elements.namedItem("password").value})
 if(error){note.textContent='Không thể đổi mật khẩu. Hãy dùng mật khẩu khác hoặc đăng nhập lại.';return}
 panel.innerHTML='<h1>Đã đổi mật khẩu</h1><a href="/account">Về hồ sơ</a>'
 })
 return
 }
 go('/account')
 return
 }
 function verify(email,reset,wait=60){
 note.textContent=''
 panel.innerHTML='<h1>Kiểm tra email</h1><p>Mở liên kết trong thư gửi đến <strong></strong> để '+(reset?'đặt lại mật khẩu.':'xác nhận và tự động đăng nhập trên trình duyệt mở liên kết.')+' Kiểm tra cả thư rác.</p><details><summary style="cursor:pointer">Thư có mã xác nhận? Nhập mã tại đây</summary><form><label>Mã xác nhận<input name="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" required maxlength="10"></label><button class="primary">Xác nhận mã</button></form></details><button type="button" class="primary" id="resendMail">Gửi lại email</button><a href="/login">Về đăng nhập</a> · <a href="'+(reset?'/login?reset':'/register')+'">Đổi email</a>'
 panel.querySelector('strong').textContent=email
 if(!reset)panel.querySelector('details').insertAdjacentHTML('beforebegin','<p>Chỉ tài khoản chưa xác nhận mới nhận được thư. Nếu đã xác nhận, hãy <a href="/login">đăng nhập</a> hoặc <a href="/login?reset">đặt lại mật khẩu</a>.</p>')
 const button=panel.querySelector('#resendMail')
 const countdown=()=>{
 button.disabled=wait>0
 button.style.opacity=wait>0?'.65':'1'
 button.textContent=wait>0?'Gửi lại sau '+wait+' giây':'Gửi lại email'
 if(wait>0&&button.isConnected){wait--;setTimeout(countdown,1000)}
 }
 countdown()
 button.onclick=async()=>{
 button.disabled=true
 try{
 const {error}=reset?await db.auth.resetPasswordForEmail(email,{redirectTo}):await db.auth.resend({type:'signup',email,options:{emailRedirectTo:redirectTo}})
 if(error){
 note.textContent=mailError(error)
 if(error.code==='over_email_send_rate_limit'){button.textContent='Tạm hết lượt gửi email';return}
 }else note.textContent=reset?'Đã yêu cầu gửi thư đặt lại mật khẩu.':'Đã gửi yêu cầu. Chỉ tài khoản chưa xác nhận mới nhận được thư.'
 }catch{note.textContent='Không kết nối được. Vui lòng thử lại.'}
 wait=60;countdown()
 }
 bind(async f=>{
 window.resetInProgress=reset
 try{
 const {data,error}=await db.auth.verifyOtp({email,token:f.elements.namedItem("otp").value.trim(),type:reset?'recovery':'signup'})
 if(error||!data.session){note.textContent='Mã không hợp lệ hoặc đã hết hạn. Hãy kiểm tra thư mới nhất.';return}
 go(reset?'/login?password':'/')
 }finally{window.resetInProgress=false}
 })
 }
 function mailError(error){
 if(error.code==='over_email_send_rate_limit')return 'MâyGo đã hết lượt gửi email trong giờ này. Hãy thử lại sau khoảng một giờ. Nếu đã xác nhận email, bạn có thể đăng nhập ngay.'
 if(error.status===429)return 'Đã đạt giới hạn gửi email. Hãy thử lại sau.'
 if(error.code==='email_address_not_authorized')return 'Dịch vụ email chưa cho phép gửi đến địa chỉ này. Vui lòng liên hệ quản trị viên.'
 return 'Không gửi được email. Hãy kiểm tra địa chỉ và thử lại.'
 }
 if(location.pathname==='/account'){
 panel.innerHTML='<h1>Cần đăng nhập</h1><p>Không tìm thấy phiên đăng nhập trên trình duyệt này.</p><a class="primary" href="/login">Đăng nhập lại</a>'
 return
 }
 const reset=location.search==='?reset',resend=location.search==='?resend'
 const title=reset?'Quên mật khẩu':resend?'Gửi lại email xác nhận':reg?'Đăng ký':'Đăng nhập'
 panel.innerHTML='<h1>'+title+'</h1><form>'+(reg?'<label>Tên hiển thị<input name="nickname" required maxlength="50"></label>':'')+'<label>Email<input type="email" name="email" autocomplete="email" required></label>'+(reset||resend?'':reg?passwordField+confirmField:passwordField.replace('new-password','current-password').replace('minlength="8"','').replace('Tối thiểu 8 ký tự','Nhập mật khẩu'))+'<button class="primary">'+(reset?'Gửi liên kết đặt lại':title)+'</button></form>'+(!reg&&!reset&&!resend?'<a href="/login?reset">Quên mật khẩu?</a><br><a href="/login?resend">Gửi lại email xác nhận</a>':'')
 if(resend)panel.querySelector('h1').insertAdjacentHTML('afterend','<p>Dành cho tài khoản đã đăng ký nhưng chưa xác nhận email. Nếu bạn đã xác nhận, hãy <a href="/login">đăng nhập</a>.</p>')
 bind(async f=>{
 const email=f.elements.namedItem("email").value.trim().toLowerCase()
 if(reg&&!f.elements.namedItem("nickname").value.trim()){note.textContent='Nhập tên hiển thị.';return}
 const internal=email==='admin@admin.com'
 if(internal&&(reg||reset||resend)){note.textContent='Tên đăng nhập nội bộ chỉ dùng để đăng nhập bằng mật khẩu.';return}
 const destination=internal||new URLSearchParams(location.search).get('admin')==='users'?'/admin#users':'/'
 window.maygoLoginDestination=destination
 const creds={email:internal?'maygo.admin.8a87948750046670@example.com':email,password:f.elements.namedItem("password")?.value}
 if(reg){
   const r=await fetch('/api/config?registration=1',{cache:'no-store'})
   if(!r.ok||!(await r.json()).directRegistration){
     note.textContent='Đăng ký trực tiếp chưa được bật. Vui lòng thử lại sau.'
     return
   }
 }
 const {data,error}=reset?await db.auth.resetPasswordForEmail(email,{redirectTo}):resend?await db.auth.resend({type:'signup',email,options:{emailRedirectTo:redirectTo}}):reg?await db.auth.signUp({...creds,options:{data:{name:f.elements.namedItem("nickname").value.trim()},emailRedirectTo:redirectTo}}):await db.auth.signInWithPassword(creds)
 if(error){
 if(error.code==='email_not_confirmed'&&!reg){verify(email,false,0);return}
 if(error.status===429||error.code==='over_email_send_rate_limit'||reset||resend||error.code==='email_address_not_authorized'){note.textContent=mailError(error);return}
 note.textContent=error.status===429?'Đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.':error.code==='email_not_confirmed'?'Hãy xác nhận email trước khi đăng nhập.':reg?'Không thể đăng ký. Kiểm tra email và mật khẩu.':reset||resend?'Chưa gửi được email. Vui lòng thử lại.':'Email hoặc mật khẩu chưa đúng.'
 return
 }
 if(data?.session){go(destination);return}
 if(reg){note.textContent='Chưa hoàn tất đăng ký. Vui lòng thử lại sau.';return}
 verify(email,reset)
 })
}).catch(()=>{panel.innerHTML='<p>Không thể tải tài khoản. Hãy kiểm tra kết nối.</p><button class="primary" onclick="location.reload()">Thử lại</button>'})

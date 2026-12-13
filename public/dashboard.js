const el=id=>document.getElementById(id)
function displayName(value){
 const name=value||'Thành viên MâyGo'
 el('display').textContent=name
 el('avatar').textContent=name.split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase()
}
ready.then(async({user,db,isAdmin,go})=>{
 if(!user){el('state').innerHTML='Bạn cần đăng nhập để xem tài khoản.<a href="/login">Đăng nhập</a>';return}
 if(location.search==='?password'){go('/login?password');return}
 const internal=user.email==='maygo.admin.8a87948750046670@example.com'
 el('address').value=internal?'admin@admin.com':user.email
 if(internal){
 el('addressLabel').textContent='Tên đăng nhập'
 el('statusLabel').textContent='Tài khoản nội bộ'
 el('hint').textContent='Tài khoản này không nhận email đặt lại mật khẩu.'
 }
 el('verified').textContent=internal?'Đã kích hoạt':user.email_confirmed_at?'Đã xác nhận':'Chưa xác nhận'
 const fallback=typeof user.user_metadata?.name==='string'?user.user_metadata.name.trim().slice(0,50):''
 displayName(fallback)
 el('state').hidden=true
 el('dashboard').hidden=false
 el('out').hidden=false
 el('out').onclick=async()=>{
 el('out').disabled=true
 const {error}=await db.auth.signOut({scope:'local'})
 if(!error)go('/login')
 else{el('out').disabled=false;el('feedback').textContent='Không thể đăng xuất. Hãy thử lại.'}
 }
 isAdmin().then(admin=>{
 el('role').textContent=admin?'Quản trị viên':'Khách hàng'
 if(admin)el('adminSlot').innerHTML='<a class="primary" href="/admin">Trang quản trị</a>'
 }).catch(()=>el('role').textContent='Chưa tải được quyền')
 let offset=0
 const list=el('historyList'),more=el('more')
 async function loadOrders(){
 more.disabled=true
 const {data,error}=await db.from('orders').select('id,items,created_at,status').eq('user_id',user.id).order('created_at',{ascending:false}).range(offset,offset+5)
 more.disabled=false
 if(error){more.hidden=false;more.textContent='Thử lại';if(!offset)list.textContent='Không tải được đơn.';return}
 if(!offset)list.replaceChildren()
 if(!offset&&!data.length)list.innerHTML='<div class="empty">Bạn chưa lưu đơn mẫu nào.<a href="/">Khám phá sản phẩm</a></div>'
 for(const row of data.slice(0,5)){
 const detail=document.createElement('details'),title=document.createElement('summary'),p=document.createElement('p')
 const summary=String(row.items?.summary||'Đơn mẫu')
 title.textContent=new Date(row.created_at).toLocaleDateString('vi-VN')+' · '+summary.split('\n')[0]
 const marker=document.createElement('span')
 const phases={pending:['Chờ xem','#fff4d9','#825306'],reviewed:['Đã xem','#e0f7ee','#126242'],cancelled:['Đã hủy','#fce8ed','#952745']}
 const [label,background,color]=phases[row.status]||phases.pending
 marker.textContent=label
 marker.className='tag'
 Object.assign(marker.style,{display:'inline-block',background,color,margin:'4px 0 4px 10px'})
 title.append(marker)
 p.textContent=(row.id?'Mã đơn mẫu #'+row.id.slice(0,8).toUpperCase()+'\n':'')+summary
 detail.append(title,p);list.append(detail)
 }
 offset+=Math.min(data.length,5)
 more.textContent='Xem thêm';more.hidden=data.length<=5
 el('count').textContent=offset?offset+' đơn'+(more.hidden?'':' đã tải'):''
 }
 more.onclick=loadOrders
 loadOrders()
 const {data,error}=await db.from('profiles').select('name').eq('user_id',user.id).maybeSingle()
 if(error){el('feedback').innerHTML='<a href="/account">Tải lại hồ sơ</a>';return}
 const input=el('nick')
 input.value=data?.name||fallback
 displayName(input.value)
 el('profile').onsubmit=async e=>{
 e.preventDefault()
 const name=input.value.trim()
 if(!name){el('feedback').textContent='Hãy nhập tên hiển thị.';return}
 el('save').disabled=input.disabled=true
 const {error}=await db.from('profiles').upsert({user_id:user.id,name})
 el('save').disabled=input.disabled=false
 el('feedback').textContent=error?'Không lưu được. Hãy thử lại.':'Đã lưu hồ sơ.'
 if(!error){input.value=name;displayName(name)}
 }
 input.disabled=el('save').disabled=false
}).catch(()=>{el('state').hidden=false;el('state').innerHTML='Chưa tải được hồ sơ.<a href="/account">Thử lại</a>'})

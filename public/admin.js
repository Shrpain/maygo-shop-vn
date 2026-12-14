;(()=>{
const byId=id=>document.getElementById(id)
const paths={
 overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 categories:'M3 5h18v4H3zM3 11h18v4H3zM3 17h18v3H3z',
 products:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 orders:'M4 3h16v19l-4-2-4 2-4-2-4 2zM8 8h8M8 12h8M8 16h4',
 users:'M15 21v-2a6 5 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4a4 4 0 0 1 0 7m2 4q4 1 4 6',
 supplier:'m3 8 9-5 9 5v13H3zM7 21V11h10v10M7 14h10M7 17h10',
 user:'M20 21a8 7 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 exit:'M10 3H4v18h6M9 12h12m-5-5 5 5-5 5',
 store:'M4 12v9h16v-9M2 9l3-6h14l3 6a3.3 3.3 0 0 1-6.6 0 3.4 3.4 0 0 1-6.8 0A3.3 3.3 0 0 1 2 9M9 21v-6h6v6',
 reload:'M20 10a8 8 0 1 0-.5 6M20 4v6h-6',
 pending:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'
}
const icon=key=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(node=>node.insertAdjacentHTML('afterbegin',icon(node.dataset.icon)))
const links=[...document.querySelectorAll('nav a')]
let toastTimer
function notify(message){
 const toast=byId('toast')
 toast.textContent=message
 toast.hidden=false
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>toast.hidden=true,4000)
}
function cell(tr,value){
 const td=tr.insertCell()
 td.textContent=value
 return td
}
const fmt=value=>Number(value??0).toLocaleString('vi-VN')
window.adminViews.overview=async(root,{db})=>{
 const {data,error}=await db.rpc('maygo_overview')
 if(error||!data)throw new Error()
 root.innerHTML='<div class="metrics"></div><section class="card" aria-label="Thao tác quản trị"><div class="toolbar admin-shortcuts"><a class="secondary" href="#categories?add=1">Thêm danh mục</a><a class="primary" href="#products?add=1">Thêm sản phẩm</a><a class="secondary" href="#orders?add=1">Tạo đơn mẫu</a><a class="secondary" href="#users?add=1">Thêm khách hàng</a></div><p class="muted">Chọn tab hoặc bấm Chi tiết để xem hồ sơ; các nút Sửa và Xóa nằm cạnh từng dòng có thể quản lý.</p></section><section class="card"><div class="row-between"><h2>Đơn mẫu gần đây</h2><a href="#orders">Xem tất cả</a></div><div class="table-wrap"><table class="recent"><thead><tr><th>Khách hàng</th><th>Mã đơn</th><th>Ngày lưu</th><th>Trạng thái</th></tr></thead><tbody></tbody></table></div></section>'
 const metrics=root.querySelector('.metrics')
 for(const [key,title,href] of [['users','Người dùng','users'],['products','Sản phẩm','products'],['orders','Đơn mẫu','orders'],['pending','Chờ xem','orders?status=pending']]){
 const link=document.createElement('a')
 link.href='#'+href
 link.innerHTML='<div class="row-between"><span class="muted">'+title+'</span><i>'+icon(key)+'</i></div><strong>'+fmt(data[key])+'</strong>'
 if(key==='products')link.insertAdjacentHTML('beforeend','<span class="muted">'+fmt(data.active)+' đang hiển thị</span>')
 metrics.append(link)
 }
 if(!data.recent?.length){
 root.querySelector('.table-wrap').innerHTML='<p class="empty-state">Chưa có đơn mẫu nào được lưu.</p>'
 return
 }
 const tbody=root.querySelector('tbody')
 for(const item of data.recent){
 const tr=tbody.insertRow()
 cell(tr,item.name||'Khách hàng')
 const code=cell(tr,String(item.id).slice(0,8).toUpperCase())
 code.title=String(item.id)
 cell(tr,new Date(item.created_at).toLocaleDateString('vi-VN'))
 const label=document.createElement('span')
 const status=['pending','reviewed','cancelled'].includes(item.status)?item.status:'pending'
 label.textContent=({pending:'Chờ xem',reviewed:'Đã xem',cancelled:'Đã hủy'})[status]
 label.className='badge '+status
 cell(tr,'').append(label)
 }
}
window.adminViews.supplier=async(root,{db,user,go,notify})=>{
 root.innerHTML=`<section class="card"><h2>Kết nối FreeSDM</h2>
 <p class="muted" data-state>Đang kiểm tra kết nối…</p>
 <form hidden><label for="keyInput">Mã API đại lý</label>
 <div class="toolbar" style="margin:10px 0;display:flex;flex-wrap:wrap;gap:10px">
 <input id="keyInput" type="password" autocomplete="off" spellcheck="false" required maxlength="64" placeholder="tgb_…" style="min-width:0;flex:1 1 250px">
 <button class="primary" type="submit">Kiểm tra và lưu</button>
 <button type="button" class="secondary" data-remove hidden>Xóa khóa</button></div></form>
 <small class="muted">Khóa được mã hóa trên máy chủ và dùng chung cho quản trị viên. Sản phẩm VND tự cập nhật khi mở cửa hàng, tối đa một lần mỗi 15 phút. Không đặt mua hay trừ ví.</small>
 <p role="status" aria-live="polite"></p></section>
 <section class="card" style="margin-top:20px"><div class="toolbar"><h2>Danh mục nguồn · Chỉ đọc</h2><input type="search" placeholder="Tìm trong kho" aria-label="Tìm trong kho" hidden></div><div class="table-wrap"></div></section>`
 const $=s=>root.querySelector(s)
 const form=$('form'),key=$('#keyInput'),remove=$('[data-remove]'),state=$('[data-state]'),msg=$('[role=status]'),wrap=$('.table-wrap'),input=$('[type=search]')
 let revision,products=[],busy=false
 function draw(){
 wrap.innerHTML='<table><thead><tr><th>Sản phẩm</th><th>Giá nguồn</th><th>Tồn kho</th></tr></thead><tbody></tbody></table>'
 const body=$('tbody')
 for(const p of products.filter(x=>x.name.toLowerCase().includes(input.value.trim().toLowerCase()))){
 const tr=body.insertRow()
 cell(tr,p.name);cell(tr,fmt(p.price)+' đ');cell(tr,p.stock>0?'Còn '+fmt(p.stock):'Hết hàng')
 }
 if(!body.rows.length)wrap.innerHTML='<p class="empty-state">Không có sản phẩm phù hợp.</p>'
 }
 async function request(method){
 if(busy)return
 busy=true
 for(const b of form.querySelectorAll('button'))b.disabled=true
 msg.textContent=method==='POST'?'Đang kiểm tra mã…':method==='DELETE'?'Đang xóa…':''
 try{
 const {data:{session}}=await db.auth.getSession()
 if(session?.user.id!==user.id){go('/login');return}
 const init={method,headers:{authorization:'Bearer '+session.access_token},cache:'no-store'}
 if(method!=='GET'){
 init.headers['Content-Type']='application/json'
 init.body=JSON.stringify({revision,token:method==='POST'?key.value.trim():undefined})
 key.value=''
 }
 const response=await fetch('/api/supplier',init)
 if(response.status===403){go('/account');return}
 const data=await response.json()
 if(!response.ok)throw Error(data.message||'Vui lòng thử lại.')
 revision=data.revision
 products=data.products||[]
 state.textContent=(data.configured?'Đã lưu khóa · '+new Date(data.updatedAt).toLocaleString('vi-VN'):data.connected?'Đang dùng khóa Vercel':'Chưa lưu khóa')+(data.connected?' · '+products.length+' sản phẩm':'')
 form.hidden=false
 remove.hidden=!data.configured
 key.placeholder=data.configured?'Nhập mã mới để thay khóa':'tgb_…'
 msg.textContent=data.message||(method==='POST'?'Đã kiểm tra và lưu khóa.':method==='DELETE'?'Đã xóa khóa đã lưu.':'')
 input.value=''
 input.hidden=!products.length
 if(data.connected){
 const sync=await fetch('/api/sync',{cache:'no-store'}).then(r=>r.json()).catch(()=>null)
 if(sync?.synced!=null)msg.textContent+=' Đã đồng bộ '+sync.synced+' sản phẩm.'
 else if(!sync?.skip)msg.textContent+=' Chưa đồng bộ được cửa hàng.'
 }
 if(products.length)draw()
 else wrap.textContent=data.connected?'Kho chưa có sản phẩm VND.':'Chưa có dữ liệu từ FreeSDM.'
 }catch(e){
 if(form.hidden)state.textContent='Chưa tải được cấu hình. Hãy chọn Làm mới.'
 msg.textContent=e instanceof TypeError?'Lỗi kết nối. Hãy thử lại.':e.message
 }finally{busy=false;for(const b of form.querySelectorAll('button'))b.disabled=false}
 }
 input.oninput=draw
 form.onsubmit=e=>{e.preventDefault();request('POST')}
 remove.onclick=()=>{if(confirm('Xóa khóa FreeSDM đã lưu cho tất cả quản trị viên?'))request('DELETE')}
 await request('GET')
}
ready.then(async({db,user,go,isAdmin})=>{
 if(!user){go(location.hash.startsWith('#users')?'/login?admin=users':'/login');return}
 if(!await isAdmin()){go('/account');return}
 byId('gate').hidden=true
 byId('consoleApp').hidden=false
 byId('logout').onclick=async e=>{
 const button=e.currentTarget
 button.disabled=true
 try{
 const {error}=await db.auth.signOut({scope:'local'})
 if(error)throw error
 go('/login')
 }catch{button.disabled=false;notify('Đăng xuất chưa thành công. Vui lòng thử lại.')}
 }
 let generation=0
 const refresh=async()=>{
 const step=++generation
 const current=links.find(link=>link.hash===location.hash.split('?')[0])||links[0]
 const key=current.hash.slice(1)
 links.forEach(link=>link===current?link.setAttribute('aria-current','page'):link.removeAttribute('aria-current'))
 current.scrollIntoView({block:'nearest',inline:'nearest'})
 byId('title').textContent=current.textContent
 document.title=current.textContent+' • Quản trị MâyGo'
 byId('reload').disabled=true
 const root=document.createElement('div')
 root.innerHTML='<p class="empty-state" role="status">Đang tải dữ liệu…</p>'
 byId('content').replaceChildren(root)
 try{
 await window.adminViews[key](root,{db,user,refresh,notify,go})
 }catch{
 root.innerHTML='<section class="card empty-state" role="alert">Không thể tải dữ liệu.<br><button>Thử lại</button></section>'
 root.querySelector('button').onclick=refresh
 }finally{if(step===generation)byId('reload').disabled=false}
 }
 byId('reload').onclick=refresh
 window.addEventListener('hashchange',()=>{window.scrollTo(0,0);refresh()})
 await refresh()
}).catch(()=>{
 byId('consoleApp').hidden=true
 byId('gate').hidden=false
 byId('gate').innerHTML='Chưa kiểm tra được quyền truy cập.<br><a class="primary" href="/admin">Thử lại</a> <a class="secondary" href="/account">Về hồ sơ</a>'
})
})()

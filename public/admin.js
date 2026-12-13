;(()=>{
const byId=id=>document.getElementById(id)
const paths={
 overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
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
 root.innerHTML='<div class="metrics"></div><section class="card"><div class="row-between"><h2>Đơn mẫu gần đây</h2><a href="#orders">Xem tất cả</a></div><div class="table-wrap"><table class="recent"><thead><tr><th>Khách hàng</th><th>Mã đơn</th><th>Ngày lưu</th><th>Trạng thái</th></tr></thead><tbody></tbody></table></div></section>'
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
window.adminViews.supplier=async(root,{db,user,go})=>{
 const {data:{session}}=await db.auth.getSession()
 if(session?.user.id!==user.id){go('/login');return}
 const response=await fetch('/api/supplier',{headers:{authorization:'Bearer '+session.access_token},cache:'no-store'})
 if(response.status===403){go('/account');return}
 const data=await response.json()
 root.innerHTML='<section class="card"><div class="toolbar"><h2>Danh mục nguồn</h2><span class="badge">Chỉ xem</span></div><p class="muted">Giá và số lượng lấy từ FreeSDM. Cửa hàng không tự động đặt mua.</p><div class="table-wrap"></div></section>'
 const wrap=root.querySelector('.table-wrap')
 if(!response.ok){
 wrap.className='empty-state'
 wrap.textContent=data.message||'Không tải được dữ liệu kho. Hãy thử làm mới.'
 return
 }
 const input=document.createElement('input')
 input.type='search'
 input.placeholder='Tìm trong kho'
 input.setAttribute('aria-label','Tìm trong kho')
 root.querySelector('.toolbar').append(input)
 const render=()=>{
 wrap.innerHTML='<table><thead><tr><th>Sản phẩm</th><th>Giá nguồn</th><th>Tồn kho</th></tr></thead><tbody></tbody></table>'
 const tbody=wrap.querySelector('tbody')
 for(const item of data.products.filter(x=>x.name.toLowerCase().includes(input.value.trim().toLowerCase()))){
 const tr=tbody.insertRow()
 cell(tr,item.name)
 cell(tr,fmt(item.price)+' đ')
 cell(tr,item.stock>0?'Còn '+fmt(item.stock):'Hết hàng')
 }
 if(!tbody.rows.length)wrap.innerHTML='<p class="empty-state">Không có sản phẩm phù hợp.</p>'
 }
 input.oninput=render
 render()
}
ready.then(async({db,user,go,isAdmin})=>{
 if(!user){go('/login');return}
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

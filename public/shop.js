const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>',bag=icon('M4 7h16l1 14H3ZM8 9V6a4 4 0 018 0v3')
basket.insertAdjacentHTML('afterbegin',bag)
guide.insertAdjacentHTML('afterbegin',icon('M22 12a10 10 0 11-20 0 10 10 0 0120 0M9 9a3 3 0 116 0c0 2-3 2-3 4m0 4v-.2'))
search.insertAdjacentHTML('afterbegin',icon('M17 10a7 7 0 11-14 0 7 7 0 0114 0m-2 5 6 6'))
sortbox.insertAdjacentHTML('beforeend',icon('M7 10l5 5 5-5'))
let cats=new Map([[0,'Tất cả'],[1,'Giải trí'],[2,'Công việc'],[3,'Thiết kế'],[4,'Học tập']])
const colors={muse:['#6236da','white'],
 netflix:['#101010','#ed1022'], spotify:['#101713','#1ed760'], openai:['#10a37f','white'],
 canva:['linear-gradient(135deg,#05d7ca,#8029ef)','white'],youtube:['#ff0020','white'],
 duolingo:['#57cc02','white'],grammarly:['#07856d','white'],notion:['#f1f1f7','black']
}
function tile(key,style=''){
 const safe=Object.hasOwn(colors,key)?key:'notion'
 const [bg,fg]=colors[safe]
 return `<div class="tile" style="background:${bg};${style}"><i style="background:${fg};--icon:url(${safe}.svg)"></i></div>`
}
const money=v=>v.toLocaleString('vi-VN')+'đ'
const escapeHtml=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
art.innerHTML=tile('netflix','left:14%;top:11%;transform:rotate(-14deg)')+tile('spotify','right:10%;top:36%;transform:rotate(14deg)')+tile('openai','left:18%;bottom:12%;transform:rotate(12deg);background:white').replace('background:white;--icon','background:black;--icon')
let category=0,items={},products=new Map()
async function loadCatalog(){
 const [{data,error},categories]=await Promise.all([account.db.from('products').select('id,name,icon,category,price,months,active,source_sku,stock').eq('active',true).order('id'),account.db.from('categories').select('id,name,sort_order').order('sort_order').order('id')])
 if(!categories.error&&Array.isArray(categories.data))cats=new Map([[0,'Tất cả'],...categories.data.filter(c=>Number.isSafeInteger(c.id)&&c.id>0&&typeof c.name==='string').map(c=>[c.id,c.name])])
 if(error||!Array.isArray(data))throw Error('catalog')
 const rows=data.filter(p=>p.active&&Number.isSafeInteger(p.id)&&p.id>=0&&Number.isInteger(p.price)&&p.price>0&&Number.isInteger(p.months)&&cats.has(p.category))
 products=new Map(rows.sort((a,b)=>Number(!!b.source_sku)-Number(!!a.source_sku)||Number(a.stock===0)-Number(b.stock===0)).map(p=>[String(p.id),p]))
}
function save(){syncCart();num.textContent=Object.values(items).reduce((a,b)=>a+b,0)}
function render(){
 tabs.innerHTML=Array.from(cats,([i,c])=>`<button aria-pressed="${i===category}" class="${i===category?'active':''}" onclick="category=${i};render()">${escapeHtml(c)}</button>`).join('')
 const rows=Array.from(products.values()).filter(d=>(!category||category===d.category)&&d.name.toLowerCase().includes(q.value.trim().toLowerCase())).sort((a,b)=>[0,1,-1][sort.selectedIndex]*(a.price-b.price))
 grid.innerHTML=rows.map(d=>`<article style="min-width:0;overflow-wrap:anywhere"><div class="row">${tile(d.icon)}<small>${escapeHtml(cats.get(d.category))}</small></div><h3>${escapeHtml(d.name)}</h3><p>${d.source_sku?(d.stock?'Còn '+d.stock+' · '+escapeHtml(d.source_sku):'Hết hàng'):(d.id<8?'Mẫu · ':'')+'Thời hạn '+d.months+' tháng'}</p><div class="row bottom" style="flex-wrap:wrap"><strong>${money(d.price)}</strong><button class="add" ${d.stock===0?'disabled':''} aria-label="Thêm ${escapeHtml(d.name)} vào giỏ" onclick="change(${d.id},1)">${bag}</button></div></article>`).join('')||(products.size?'<p>Không tìm thấy gói phù hợp.</p>':'<p>Chưa có sản phẩm đang bán.</p>')
}
function show(t,h){box.innerHTML='<div class="row"><h2>'+t+'</h2><button aria-label="Đóng" onclick="box.close()">✕</button></div>'+h;if(!box.open)box.showModal()}
function limit(i){return Math.min(999,products.get(String(i))?.stock??999)}
function change(i,v){items[i]=Math.min(limit(i),(items[i]||0)+v);if(!items[i])delete items[i];save();cart()}
function cart(){
let total=0,lines=[]
let html=Object.entries(items).map(([i,v])=>{const {name:n,price:p,months:m,source_sku:sku}=products.get(i);total+=p*v;lines.push(n+' ('+(sku||m+' tháng')+') × '+v+' — '+money(p*v));return `<div class="row"><div style="overflow-wrap:anywhere;min-width:0">${escapeHtml(n)}<br><small>${sku?escapeHtml(sku):m+' tháng'} · ${money(p*v)}</small></div><div class="row"><button aria-label="Giảm" onclick="change(${i},-1)">−</button>${v}<button aria-label="Tăng" ${v>=limit(i)?'disabled':''} onclick="change(${i},1)">+</button></div></div>`}).join('')
show('Giỏ hàng',total?html+'<div class="row">Tổng cộng<strong>'+money(total)+'</strong></div><button class="purple" id="order">Xem lại đơn hàng</button>':'<p>Giỏ hàng đang trống.</p><button class="purple" onclick="box.close()">Tiếp tục mua sắm</button>')
if(total)document.querySelector('#order').onclick=()=>{
if(!account?.user){sessionStorage.setItem('resumeOrder',JSON.stringify({cart:items,time:Date.now()}));location.href='/login';return}
show('Đơn hàng mẫu','<textarea readonly id="summary">'+escapeHtml(lines.join('\n'))+'\nTổng cộng '+money(total)+'</textarea><p>Bản thử nghiệm chưa gửi đơn hoặc thu tiền. Bạn có thể lưu nội dung đơn bằng cách sao chép.</p><button class="purple" onclick="copyOrder(this)">Sao chép đơn</button><button onclick="saveDemo(this)">Lưu đơn mẫu</button><button onclick="cart()">Chỉnh sửa giỏ hàng</button>')
}
}
async function copyOrder(b){summary.select();try{await navigator.clipboard.writeText(summary.value);b.textContent='Đã sao chép'}catch{b.textContent='Chọn Sao chép trên thiết bị'}}
function help(){show('Hướng dẫn','<p>Chọn danh mục hoặc tìm tên dịch vụ. Nhấn biểu tượng túi trên gói bạn thích để thêm vào giỏ.</p><p>Dùng nút + và − để chỉnh số lượng. Chọn “Xem lại đơn hàng” để sao chép đơn mẫu.</p><p>Các gói minh họa dành cho tài khoản cá nhân của bạn. Không cung cấp mật khẩu hoặc mã OTP.</p>')}
let account,queue=Promise.resolve()
function syncCart(){
 if(!account.user){localStorage.maygo=JSON.stringify(items);return}
 const snapshot={...items}
 queue=queue.then(async()=>{
 const {error}=await account.db.from('carts').upsert({user_id:account.user.id,items:snapshot})
 if(error)document.querySelector('footer').textContent='Chưa đồng bộ được giỏ hàng.'
 })
}
async function saveDemo(b){
 if(!account.user){sessionStorage.setItem('resumeOrder',JSON.stringify({cart:items,time:Date.now()}));location.href='/login';return}
 b.disabled=true
 const {error}=await account.db.from('orders').insert({user_id:account.user.id,items:{summary:document.querySelector('#summary').value}})
 b.textContent=error?'Thử lưu lại':'Đã lưu trong hồ sơ'
 b.disabled=!error
}
function cleanCart(value){
 return Object.fromEntries(Object.entries(value||{}).filter(([k,v])=>products.has(k)&&limit(k)>0&&Number.isSafeInteger(v)&&v>0&&v<=999).map(([k,v])=>[k,Math.min(v,limit(k))]))
}
async function resumeOrder(a){
 const raw=sessionStorage.getItem('resumeOrder')
 if(!raw)return
 const pending=JSON.parse(raw)
 if(Date.now()-pending.time>1800000||JSON.stringify(pending.cart)!==localStorage.maygo){
 sessionStorage.removeItem('resumeOrder');return
 }
 const merged={...items}
 for(const [k,v] of Object.entries(cleanCart(pending.cart)))merged[k]=Math.min(limit(k),(merged[k]||0)+v)
 const {error}=await a.db.from('carts').upsert({user_id:a.user.id,items:merged})
 if(error){
 show('Chưa đồng bộ được giỏ hàng','<p>Giỏ hàng khách vẫn còn trên thiết bị.</p><button class="purple" onclick="location.reload()">Thử lại</button>')
 return
 }
 sessionStorage.removeItem('resumeOrder')
 if(localStorage.maygo===JSON.stringify(pending.cart))localStorage.removeItem('maygo')
 items=merged
 cart()
 document.querySelector('#order')?.click()
}
basket.disabled=true
grid.innerHTML='<p>Đang tải sản phẩm…</p>'
ready.then(async a=>{
 account=a
 const poll=fetch('/api/sync',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)
 await loadCatalog()
 if(a.user){
 memberLink.href='/account'
 memberLink.textContent='Tài khoản'
 const notice=sessionStorage.getItem('maygoNotice')
 sessionStorage.removeItem('maygoNotice')
 if(notice){
 const message=document.createElement('div')
 message.setAttribute('role','status')
 message.style.cssText='position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#282047;color:white;padding:14px 20px;border-radius:14px;z-index:10;width:max-content;max-width:92%;pointer-events:none'
 document.body.append(message)
 message.textContent=notice==='confirmed'?'Đã xác nhận email và đăng nhập':'Đăng nhập thành công'
 setTimeout(()=>message.remove(),3200)
 }
 const name=a.user.user_metadata?.name
 if(notice&&typeof name==='string'&&name.trim())a.db.from('profiles').upsert({user_id:a.user.id,name:name.trim().slice(0,50)},{ignoreDuplicates:true}).then(()=>{})
 const {data,error}=await a.db.from('carts').select('items').eq('user_id',a.user.id).maybeSingle()
 if(error)throw Error()
 items=cleanCart(data?.items)
 await resumeOrder(a)
 }else {try{items=cleanCart(JSON.parse(localStorage.maygo||'{}'))}catch{items={}}}
 num.textContent=Object.values(items).reduce((a,b)=>a+b,0)
 basket.disabled=false
 q.oninput=sort.onchange=render;render()
 const sync=await poll
 if(sync?.synced!=null&&!box.open){
 try{await loadCatalog();items=cleanCart(items);num.textContent=Object.values(items).reduce((a,b)=>a+b,0);render()}catch{}
 }
}).catch(()=>{grid.innerHTML='<p>Chưa tải được cửa hàng.</p><button type="button" class="purple" onclick="location.reload()">Thử lại</button>'})


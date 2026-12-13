window.adminViews.orders=async function orders(root,{db,notify}){
 const labels={pending:'Chờ xem',reviewed:'Đã xem',cancelled:'Đã hủy'}
 const colors={pending:['#fff4d9','#825306'],reviewed:['#e0f7ee','#126242'],cancelled:['#fce8ed','#952745']}
 const short=id=>'#'+String(id).slice(0,8).toUpperCase()
 const stamp=value=>new Date(value).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'})
 const create=(tag,text,cls)=>{
  const item=document.createElement(tag)
  if(text!==undefined)item.textContent=text
  if(cls)item.className=cls
  return item
 }
 const addStates=select=>{
  for(const [value,label] of Object.entries(labels))select.add(new Option(label,value))
 }
 const card=create('section',undefined,'card')
 card.innerHTML=`
  <form class="toolbar" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
   <input type="search" aria-label="Tìm đơn mẫu" placeholder="Tìm mã đơn hoặc khách hàng" maxlength="100" style="min-width:0;flex:1 1 240px">
   <select aria-label="Lọc trạng thái"><option value="">Tất cả trạng thái</option></select>
   <button type="submit" class="primary">Tìm kiếm</button>
   <button type="reset" class="secondary">Đặt lại</button>
  </form>
  <p class="muted">Đây là các đơn mẫu do khách hàng lưu. Đổi trạng thái không thu tiền hay giao hàng.</p>
  <div role="status" aria-live="polite" class="muted"></div>
  <div class="table-wrap" style="overflow:auto;margin:14px 0">
   <table aria-label="Danh sách đơn mẫu">
    <thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Ngày tạo</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
    <tbody></tbody>
   </table>
  </div>
  <div data-pages style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:flex-end">
   <button class="secondary" type="button">Trang trước</button><span></span><button class="secondary" type="button">Trang sau</button>
  </div>`
 root.replaceChildren(card)
 const get=selector=>card.querySelector(selector)
 const form=get('form'),search=get('input'),filter=get('select'),status=get('[role=status]')
 const pages=get('[data-pages]'),body=get('tbody'),table=get('.table-wrap')
 const [prev,next]=pages.querySelectorAll('button')
 addStates(filter)
 let offset=0,seq=0,term='',state=''
 const initial=new URLSearchParams(location.hash.split('?')[1]).get('status')
 if(Object.hasOwn(labels,initial))filter.value=state=initial
 const customer=row=>row.name||'Khách hàng '+short(row.user_id)
 function show(row){
  const dlg=create('dialog')
  dlg.setAttribute('aria-labelledby','order-title')
  dlg.style.cssText='width:min(500px,94vw);box-sizing:border-box;overflow-wrap:anywhere;padding:24px;max-height:88vh'
  dlg.innerHTML=`<form>
   <h2 id="order-title"></h2><p class="muted"></p>
   <div style="white-space:pre-wrap;overflow-wrap:anywhere;background:#f6f6fb;border-radius:12px;padding:16px;max-height:33vh;overflow:auto;margin:16px 0"></div>
   <label for="order-status">Trạng thái đơn mẫu</label>
   <select id="order-status" style="width:100%;margin-top:6px"></select>
   <p role="alert" style="color:#952745"></p>
   <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
    <button class="secondary" type="button">Đóng</button>
    <button class="primary" type="submit" disabled>Lưu trạng thái</button>
   </div>
  </form>`
  const f=dlg.querySelector('form'),select=f.querySelector('select'),error=f.querySelector('[role=alert]')
  const [close,save]=f.querySelectorAll('button')
  f.querySelector('h2').textContent='Đơn mẫu '+short(row.id)
  f.querySelector('p').textContent=customer(row)+' · '+stamp(row.created_at)
  f.querySelector('div').textContent=String(row.items?.summary||'Không có nội dung đơn.')
  addStates(select)
  select.value=row.status
  select.onchange=()=>{save.disabled=select.value===row.status;error.textContent=''}
  close.onclick=()=>dlg.close()
  dlg.onclose=()=>dlg.remove()
  dlg.oncancel=e=>{if(select.disabled)e.preventDefault()}
  f.onsubmit=async e=>{
   e.preventDefault()
   if(save.disabled||select.value===row.status)return
   save.disabled=close.disabled=select.disabled=true
   save.textContent='Đang lưu…'
   try{
    const {data,error:err}=await db.rpc('maygo_order_status',{p_id:row.id,p_status:select.value,p_previous:row.status})
    if(err||data!==true)throw Error()
   }catch{
    error.textContent='Không lưu được thay đổi. Hãy đóng cửa sổ, tìm lại đơn và kiểm tra trạng thái mới nhất.'
    save.textContent='Thử lại'
    save.disabled=close.disabled=select.disabled=false
    return
   }
   dlg.close()
   notify('Đã cập nhật đơn mẫu '+short(row.id))
   await load()
  }
  card.append(dlg)
  dlg.showModal()
 }
 function draw(row){
  const tr=create('tr')
  const id=create('td',short(row.id))
  id.title=row.id
  const name=create('td',customer(row))
  name.style.cssText='max-width:260px;overflow-wrap:anywhere;white-space:normal'
  const badge=create('span',labels[row.status]||'Chưa rõ','badge')
  const [background,color]=colors[row.status]||['#eef','#443']
  Object.assign(badge.style,{background,color,whiteSpace:'nowrap'})
  const mark=create('td'),action=create('td')
  mark.append(badge)
  const open=create('button','Chi tiết','secondary')
  open.setAttribute('aria-label','Chi tiết đơn '+short(row.id))
  open.onclick=()=>show(row)
  action.append(open)
  tr.append(id,name,create('td',stamp(row.created_at)),mark,action)
  body.append(tr)
 }
 async function load(){
  const ticket=++seq
  table.hidden=true
  pages.style.display='none'
  body.replaceChildren()
  status.textContent='Đang tải đơn mẫu…'
  try{
   const {data,error}=await db.rpc('maygo_orders',{p_search:term,p_status:state,p_offset:offset})
   if(seq!==ticket||!card.isConnected)return
   if(error||!Array.isArray(data?.rows))throw Error()
   const total=Number(data.total)
   if(offset&&offset>=total){offset=Math.max(0,Math.floor((total-1)/20)*20);return load()}
   if(!data.rows.length){
    status.textContent=term||state?'Không tìm thấy đơn mẫu phù hợp.':'Chưa có đơn mẫu nào.'
    return
   }
   data.rows.forEach(draw)
   table.hidden=false
   status.textContent='Đang hiển thị '+(offset+1)+'–'+(offset+data.rows.length)+' trong '+total+' đơn mẫu'
   prev.disabled=offset===0
   next.disabled=offset+20>=total
   pages.querySelector('span').textContent='Trang '+(offset/20+1)+' / '+Math.ceil(total/20)
   pages.style.display=total>20?'flex':'none'
  }catch{
   if(seq!==ticket)return
   status.textContent='Không tải được danh sách đơn. '
   const retry=create('button','Thử lại','secondary')
   retry.onclick=load
   status.append(retry)
  }
 }
 function apply(){offset=0;term=search.value.trim().replace(/^#/,'');state=filter.value;return load()}
 form.onsubmit=e=>{e.preventDefault();apply()}
 filter.onchange=apply
 search.oninput=()=>{if(!search.value&&term)apply()}
 form.onreset=e=>{e.preventDefault();search.value='';filter.value='';apply()}
 prev.onclick=()=>{offset=Math.max(0,offset-20);load()}
 next.onclick=()=>{offset+=20;load()}
 await load()
}

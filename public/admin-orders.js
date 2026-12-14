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
   <button type="button" class="secondary" data-new-order>Tạo đơn mẫu</button>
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
 async function removeOrder(row, button){
  if(!window.confirm('Xóa đơn mẫu '+short(row.id)+'? Không thể hoàn tác.'))return
  button.disabled=true
  try{
   const {data,error}=await db.rpc('maygo_admin_order_delete',{p_id:row.id,p_previous:row.status,p_previous_summary:row.items?.summary??''})
   if(error||data!==true)throw Error()
   notify('Đã xóa đơn mẫu.');if(card.isConnected)await load()
  }catch{notify('Chưa xóa được đơn. Hãy tải lại để xem trạng thái mới.')}
  finally{button.disabled=false}
 }
 function show(row){
  const dlg=create('dialog')
  dlg.setAttribute('aria-labelledby','order-title')
  dlg.style.cssText='width:min(510px,94vw);padding:24px;max-height:88vh;overflow:auto'
  dlg.innerHTML=`<form>
   <h2 id="order-title"></h2><p class="muted"></p>
   <label data-customer>Khách hàng<select name="customer" required></select></label>
   <label>Nội dung đơn mẫu<textarea name="summary" required maxlength="1800" rows="5" style="width:100%"></textarea></label>
   <label>Trạng thái đơn mẫu<select name="status" style="width:100%;margin-top:6px"></select></label>
   <p role="alert" style="color:#952745"></p>
   <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
    <button class="secondary" type="button" data-close>Đóng</button>
    <button class="secondary" type="button" data-remove>Xóa</button>
    <button class="primary" type="submit">Lưu đơn mẫu</button>
   </div></form>`
  const f=dlg.querySelector('form'),select=f.elements.status,error=f.querySelector('[role=alert]')
  const close=f.querySelector('[data-close]'),remove=f.querySelector('[data-remove]'),save=f.querySelector('[type=submit]')
  f.querySelector('h2').textContent=row?'Đơn mẫu '+short(row.id):'Tạo đơn mẫu'
  f.querySelector('p').textContent=row?customer(row)+' · '+stamp(row.created_at):'Đơn mẫu không thu tiền hay giao hàng.'
  const who=f.elements.customer
  who.disabled=!!row;who.parentNode.hidden=!!row;remove.hidden=!row
  f.elements.summary.value=row?.items?.summary??''
  addStates(select)
  select.value=row?.status??'pending'
  let busy=false
  const previous={p_id:row?.id??null,p_previous:row?.status??null,p_previous_summary:row?(row.items?.summary??''):null}
  function locked(state){busy=state;save.disabled=close.disabled=remove.disabled=state}
  async function perform(fn,params,success){
   if(busy)return
   locked(true);error.textContent=''
   try{
     const {data,error:err}=await db.rpc(fn,params)
     if(err||!data)throw Error()
     dlg.close();notify(success);if(card.isConnected)await load()
   }catch{error.textContent='Chưa lưu được. Tải lại danh sách nếu đơn đã thay đổi.'}
   finally{locked(false)}
  }
  close.onclick=()=>dlg.close()
  dlg.onclose=()=>dlg.remove()
  dlg.oncancel=e=>{if(busy)e.preventDefault()}
  f.onsubmit=e=>{
   e.preventDefault()
   const summary=f.elements.summary.value.trim()
   if(!summary||(!row&&!who.value)){error.textContent='Chọn khách hàng và nhập nội dung đơn.';return}
   perform('maygo_admin_order_write',{...previous,p_customer:row?null:who.value,p_status:select.value,p_summary:summary},row?'Đã cập nhật đơn mẫu.':'Đã tạo đơn mẫu.')
  }
  remove.onclick=()=>{if(row&&window.confirm('Xóa đơn mẫu '+short(row.id)+'? Không thể hoàn tác.'))perform('maygo_admin_order_delete',previous,'Đã xóa đơn mẫu.')}
  card.append(dlg)
  dlg.showModal()
  if(!row){
   who.add(new Option('Chọn khách hàng',''))
   save.disabled=true
   const lookup=create('input')
   lookup.placeholder='Tìm tên hoặc email khách hàng';lookup.setAttribute('aria-label','Tìm khách cho đơn mẫu')
   let version=0
   const findPeople=async()=>{
    const key=++version
    who.replaceChildren(new Option('Đang tìm khách hàng…',''))
    save.disabled=true
    try{
     const {data,error:err}=await db.rpc('maygo_users',{p_search:lookup.value.trim().slice(0,100),p_offset:0})
     if(key!==version||!dlg.isConnected)return
     if(err||!Array.isArray(data?.rows))throw Error()
     who.replaceChildren(new Option('Chọn khách hàng',''))
     for(const person of data.rows.filter(p=>!p.admin))who.add(new Option(person.name+' · '+(person.email||''), person.id))
     save.disabled=false
    }catch{if(key===version&&dlg.isConnected){who.replaceChildren(new Option('Chưa tải được khách',''));error.textContent='Hãy thử tìm lại.'}}
   }
   const lookupButton=create('button','Tìm khách','secondary');lookupButton.type='button';lookupButton.onclick=findPeople
   who.before(lookup,lookupButton);findPeople()
  }
 }
 get('[data-new-order]').onclick=()=>show(null)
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
  const open=create('button','Sửa','secondary')
  open.setAttribute('aria-label','Sửa đơn '+short(row.id))
  open.onclick=()=>show(row)
  const remove=create('button','Xóa','secondary')
  remove.setAttribute('aria-label','Xóa đơn '+short(row.id))
  remove.onclick=()=>removeOrder(row,remove)
  const buttons=create('div',undefined,'record-actions')
  buttons.append(open,remove);action.append(buttons)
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
 if(card.isConnected&&new URLSearchParams(location.hash.split('?')[1]).get('add')==='1')show(null)
}

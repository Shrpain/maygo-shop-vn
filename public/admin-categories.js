window.adminViews.categories=async(root,{db,notify})=>{
 const card=document.createElement('section')
 card.className='card'
 card.innerHTML=`<div class="toolbar"><div><h2>Danh mục cửa hàng</h2><p class="muted">Danh mục còn sản phẩm phải được chuyển sản phẩm đi trước khi xóa.</p></div>
   <button type="button" class="primary" data-add>Thêm danh mục</button></div>
   <p class="muted" role="status" aria-live="polite"></p><div class="table-wrap"><table aria-label="Danh sách danh mục">
   <thead><tr><th>Danh mục</th><th>Thứ tự</th><th>Sản phẩm</th><th>Thao tác</th></tr></thead><tbody></tbody>
   </table></div><dialog aria-labelledby="category-form-title"><form>
    <h2 id="category-form-title"></h2>
    <label>Tên danh mục<input name="display_name" required maxlength="80"></label>
    <label>Thứ tự hiển thị<input name="sort_order" required type="number" min="0" max="999" step="1"></label>
    <p role="alert"></p><div class="record-actions"><button type="button" class="secondary" data-cancel>Hủy</button>
    <button type="submit" class="primary">Lưu danh mục</button></div></form></dialog>`
 root.replaceChildren(card)
 const $=s=>card.querySelector(s), form=$('form'),dlg=$('dialog'),message=$('[role=status]'),alert=$('[role=alert]'),body=$('tbody'),add=$('[data-add]')
 const input=form.elements.display_name,rank=form.elements.sort_order,save=form.querySelector('[type=submit]'),cancel=$('[data-cancel]')
 let selected=null,busy=false
 const button=(title,click)=>{
  const el=document.createElement('button');el.type='button';el.className='secondary';el.textContent=title;el.onclick=click;return el
 }
 async function load(){
  add.disabled=true;body.replaceChildren();message.textContent='Đang tải danh mục…'
  const [list,products]=await Promise.all([
   db.from('categories').select('id,name,sort_order').order('sort_order').order('id'),
   db.from('products').select('category')
  ])
  if(list.error||products.error){message.textContent='Chưa tải được danh mục. Bấm Làm mới để thử lại.';return}
  const counts=new Map()
  for(const p of products.data)counts.set(p.category,(counts.get(p.category)||0)+1)
  if(!card.isConnected)return
  add.disabled=false
  message.textContent=list.data.length?list.data.length+' danh mục':'Chưa có danh mục.'
  for(const row of list.data){
   const tr=body.insertRow(),used=counts.get(row.id)||0
   for(const value of [row.name,row.sort_order,used])tr.insertCell().textContent=String(value)
   const actions=document.createElement('div');actions.className='record-actions'
   const edit=button('Sửa',()=>open(row))
   edit.setAttribute('aria-label','Sửa danh mục '+row.name)
   const del=button('Xóa',async()=>{
    if(busy||used||!window.confirm('Xóa danh mục '+row.name+'?'))return
    busy=del.disabled=true
    try{
     const r=await db.from('categories').delete().eq('id',row.id).select('id').maybeSingle()
     if(r.error||!r.data){notify(['23001','23503'].includes(r.error?.code)?'Danh mục vẫn còn sản phẩm.':'Chưa xóa được danh mục.');return}
     notify('Đã xóa danh mục.');await load()
    }finally{busy=del.disabled=false}
   })
   del.disabled=used>0
   del.setAttribute('aria-label','Xóa danh mục '+row.name)
   if(used)del.title='Danh mục còn sản phẩm'
   actions.append(edit,del);tr.insertCell().append(actions)
  }
 }
 function open(row){
  selected=row;$('#category-form-title').textContent=row?'Sửa danh mục':'Thêm danh mục'
  input.value=row?.name??'';rank.value=row?.sort_order??50;alert.textContent=''
  if(!dlg.open)dlg.showModal()
  input.focus()
 }
 cancel.onclick=()=>dlg.close()
 dlg.oncancel=e=>{if(busy)e.preventDefault()}
 add.onclick=()=>open(null)
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return
  const name=input.value.trim(),sort_order=rank.valueAsNumber
  if(!name||!Number.isInteger(sort_order)||sort_order<0||sort_order>999){alert.textContent='Nhập tên và thứ tự từ 0 đến 999.';return}
  busy=cancel.disabled=save.disabled=true;alert.textContent=''
  try{
   const t=db.from('categories')
   const r=await (selected?t.update({name,sort_order}).eq('id',selected.id):t.insert({name,sort_order})).select('id').maybeSingle()
   if(r.error||!r.data){alert.textContent=r.error?.code==='23505'?'Tên danh mục đã tồn tại.':'Chưa lưu được danh mục.';return}
   dlg.close();notify(selected?'Đã sửa danh mục.':'Đã thêm danh mục.');await load()
  }finally{busy=cancel.disabled=save.disabled=false}
 }
 await load()
 if(card.isConnected&&!add.disabled&&new URLSearchParams(location.hash.split('?')[1]).get('add')==='1')open(null)
}

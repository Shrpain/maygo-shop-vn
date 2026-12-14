window.adminViews.products=async(root,{db,notify})=>{
 const {data:categoryRows,error:categoryError}=await db.from('categories').select('id,name,sort_order').order('sort_order').order('id')
 if(categoryError||!Array.isArray(categoryRows))throw Error('Chưa tải được danh mục.')
 const categories=new Map(categoryRows.map(c=>[c.id,c.name]))
 const icons={muse:'Muse',netflix:'Netflix',spotify:'Spotify',openai:'OpenAI',canva:'Canva',youtube:'YouTube',duolingo:'Duolingo',grammarly:'Grammarly',notion:'Notion'}
 const tones={muse:'#6236da',netflix:'#dc1919',spotify:'#159447',openai:'#098875',canva:'#5451ce',youtube:'#ee2020',duolingo:'#57a800',grammarly:'#07856d',notion:'#222'}
 const money=n=>n.toLocaleString('vi-VN')+'đ'
 const fields='id,name,icon,category,price,months,active,source_sku,stock'
 const {data:rows,error}=await db.from('products').select(fields).order('id')
 if(error)throw Error('Chưa tải được sản phẩm.')
 root.innerHTML=`<style>
 #goods .toolbar{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 16px}
 #goods .toolbar input{flex:1 1 170px;min-width:0}
 #goods .toolbar select,#goods button{width:auto}
 #goods .namecell,#goods .actions,#goods .dialog-actions{display:flex;gap:8px;align-items:center}
 #goods .namecell{min-width:180px;max-width:340px;white-space:normal;overflow-wrap:anywhere;font-weight:600}
 #goods .namecell i{flex:none;width:28px;height:28px}
 #goods .actions{flex-wrap:wrap} #goods .actions button{min-height:40px;white-space:nowrap;padding:8px 12px}
 #goods dialog{width:min(460px,94vw);max-height:90dvh;overflow:auto;padding:24px;border:0;border-radius:18px;color:inherit;background:white;margin:auto}
 #goods dialog::backdrop{background:#18152a77}
 #goods dialog h2{margin:0 0 18px}
 #goods dialog form{display:grid;gap:14px;min-width:0}
 #goods dialog label{display:grid;gap:6px;font-size:14px;font-weight:600;min-width:0}
 #goods dialog input:not([type=checkbox]),#goods dialog select{width:100%;min-width:0;box-sizing:border-box}
 #goods .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
 #goods .check{display:flex;align-items:center;gap:10px}
 #goods .check input{width:18px;height:18px;accent-color:#653dea}
 #goods .dialog-actions{justify-content:flex-end}
 #goods [role=alert]{color:#a22f47}
 #goods [role=alert]:empty{display:none}
 #goods [data-total]{margin-bottom:12px;font-size:14px}
 #goods .table-wrap{overflow-x:auto}
 @media(max-width:600px){#goods .toolbar>*{flex:1 1 auto}#goods table,#goods tbody,#goods tr,#goods td{display:block;white-space:normal}#goods thead{display:none}#goods tr{border-top:1px solid #e6e5f0;padding:12px 0}#goods td{padding:5px 0;border:0}#goods .actions button{flex:1}#goods .namecell{min-width:0}#goods .toolbar select{max-width:100%}}
 </style>
 <section id="goods" class="card">
 <div class="toolbar"><input type="search" placeholder="Tìm tên sản phẩm" aria-label="Tìm tên sản phẩm">
 <select aria-label="Danh mục"></select>
 <select aria-label="Hiển thị"><option value="">Tất cả trạng thái</option><option value="true">Đang bán</option><option value="false">Đã ẩn</option></select>
 <button class="primary" data-create>Thêm sản phẩm</button></div>
 <div class="muted" data-total aria-live="polite"></div>
 <div class="table-wrap"><table><thead><tr><th>Sản phẩm</th><th>Danh mục</th><th>Giá bán</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody></tbody></table></div>
 <dialog aria-labelledby="goods-title"><form>
 <h2 id="goods-title"></h2>
 <label>Tên sản phẩm<input name="name" required maxlength="100" placeholder="Tên gói dịch vụ"></label>
 <div class="pair"><label>Danh mục<select name="category"></select></label><label>Biểu tượng<select name="icon"></select></label></div>
 <div class="pair"><label>Giá bán (VND)<input name="price" type="number" min="1" max="2000000000" required step="1" inputmode="numeric"></label><label>Thời hạn (tháng)<input name="months" type="number" min="1" max="120" required step="1" inputmode="numeric"></label></div>
 <label class="check"><input type="checkbox" name="active">Hiển thị trên cửa hàng</label>
 <div role="alert"></div>
 <div class="dialog-actions"><button type="button" class="secondary">Hủy</button><button type="submit" class="primary">Lưu sản phẩm</button></div>
 </form></dialog></section>`
 const get=s=>root.querySelector(s)
 const input=get('.toolbar input'),[group,state]=root.querySelectorAll('.toolbar select'),list=get('tbody')
 const dialog=get('dialog'),form=get('form'),f=form.elements,submit=get('[type=submit]'),cancel=get('dialog button'),alertBox=get('[role=alert]')
 group.add(new Option('Tất cả danh mục',0))
 categories.forEach((name,id)=>{group.add(new Option(name,id));f.category.add(new Option(name,id))})
 for(const [key,value] of Object.entries(icons))f.icon.add(new Option(value,key))
 const text=(parent,tag,value,cls='')=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=value;parent.append(n);return n
 }
 const norm=v=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d')
 let selected=null,busy=false
 function edit(row){
 selected=row
 get('dialog h2').textContent=row?'Sửa sản phẩm':'Thêm sản phẩm'
 f.namedItem('name').value=row?.name||''
 f.category.value=row?.category??categoryRows[0]?.id??''
 f.icon.value=row?.icon||'notion'
 f.price.value=row?.price??''
 f.months.parentElement.hidden=!!row?.source_sku
 f.months.value=row?.months||1
 f.active.checked=row?.active??true
 alertBox.textContent=''
 dialog.showModal()
 f.namedItem('name').focus()
 }
 function draw(){
 const filtered=rows.filter(p=>(!group.selectedIndex||+group.value===p.category)&&(!state.value||String(p.active)===state.value)&&norm(p.name).includes(norm(input.value.trim())))
 get('[data-total]').textContent=filtered.length?filtered.length+' / '+rows.length+' sản phẩm':rows.length?'Không có sản phẩm phù hợp.':'Chưa có sản phẩm. Hãy thêm sản phẩm đầu tiên.'
 list.replaceChildren()
 for(const row of filtered){
 const tr=list.insertRow()
 const title=text(tr.insertCell(),'div','','namecell')
 const icon=Object.hasOwn(icons,row.icon)?row.icon:'notion'
 const badge=text(title,'i','')
 badge.style.cssText='mask:url(/'+icon+'.svg) center/contain no-repeat;background:'+tones[icon]
 text(title,'span',row.name)
 tr.insertCell().textContent=row.source_sku?'FreeSDM · '+row.source_sku+' · Còn '+row.stock:(categories.get(row.category)||'Chưa rõ danh mục')+' · '+row.months+' tháng'
 tr.insertCell().textContent=money(row.price)
 const status=text(tr.insertCell(),'span',row.active?'Đang bán':'Đã ẩn','badge')
 status.style.cssText=row.active?'background:#e1f8ed;color:#096142':'background:#ebeef6;color:#535571'
 const actions=text(tr.insertCell(),'div','','actions')
 const change=text(actions,'button','Sửa','secondary')
 change.onclick=()=>edit(row)
 const toggle=text(actions,'button',row.active?'Ẩn':'Hiện','secondary')
 toggle.onclick=async()=>{
 if(busy||!window.confirm((row.active?'Ẩn ':'Hiện ')+row.name+' trên cửa hàng?'))return
 toggle.disabled=true
 await write({active:!row.active},row)
 toggle.disabled=false
 }
 const remove=text(actions,'button','Xóa','secondary')
 remove.onclick=async()=>{
   if(busy||!window.confirm('Xóa '+row.name+' khỏi cửa hàng và các giỏ hàng? Đơn mẫu cũ không đổi.'))return
   busy=remove.disabled=true
   try{
     const {data,error}=await db.rpc('maygo_admin_product_delete',{p_id:row.id})
     if(error||data!==true)throw Error()
     rows.splice(rows.indexOf(row),1);draw();notify('Đã xóa sản phẩm.')
   }catch{notify('Chưa xóa được sản phẩm.')}
   finally{busy=remove.disabled=false}
 }
 }
 }
 async function write(values,row){
 if(busy)return
 busy=true
 submit.disabled=cancel.disabled=true
 alertBox.textContent=''
 try{
 const table=db.from('products')
 const query=row?table.update(values).eq('id',row.id).eq('active',row.active):table.insert(values)
 const {data,error}=await query.select(fields).single()
 if(error||!data)throw Error()
 if(row)Object.assign(row,data)
 else{rows.push(data);input.value='';group.selectedIndex=state.selectedIndex=0}
 if(dialog.open)dialog.close()
 draw()
 notify(row?'Đã cập nhật sản phẩm.':'Đã thêm sản phẩm.')
 }catch{
 const message='Chưa lưu được. Kiểm tra dữ liệu hoặc tải lại danh sách.'
 if(dialog.open)alertBox.textContent=message
 else notify(message)
 }finally{busy=false;submit.disabled=cancel.disabled=false}
 }
 get('[data-create]').disabled=!categoryRows.length
 get('[data-create]').onclick=()=>{if(categoryRows.length)edit(null)}
 cancel.onclick=()=>dialog.close()
 dialog.oncancel=e=>{if(busy)e.preventDefault()}
 form.onsubmit=e=>{
 e.preventDefault()
 const name=f.namedItem('name').value.trim()
 if(!name){alertBox.textContent='Hãy nhập tên sản phẩm.';return}
 write({name,price:+f.price.value,category:+f.category.value,months:+f.months.value,icon:f.icon.value,active:f.active.checked},selected)
 }
 input.oninput=group.onchange=state.onchange=draw
 draw()
 if(new URLSearchParams(location.hash.split('?')[1]).get('add')==='1'&&categoryRows.length)edit(null)
}

window.adminViews.users = async (root, { db, user, notify }) => {
  const el = (tag, text, css) => {
    const node = document.createElement(tag)
    if (text != null) node.textContent = text
    if (css) node.className = css
    return node
  }
  const button = (label, action, css = 'secondary') => {
    const node = el('button', label, css)
    node.type = 'button'
    node.onclick = action
    return node
  }
  const date = value => {
    const d = new Date(value)
    return value && Number.isFinite(d.getTime()) ? d.toLocaleDateString('vi-VN') : '—'
  }
  const internal = row => row.admin && (row.email === 'admin@admin.com' || /^maygo\.admin\.[a-f0-9]+@example\.com$/i.test(row.email))
  const address = row => internal(row) ? 'admin@admin.com' : row.email || 'Chưa có email'
  const status = row => internal(row) ? 'Nội bộ' : row.confirmed ? 'Đã xác nhận' : 'Chưa xác nhận'
  const role = row => row.admin ? 'Quản trị viên' : 'Khách hàng'
  const display = row => row.name || 'Chưa đặt tên'
  const host = el('section', null, 'card')
  root.replaceChildren(host)
  host.innerHTML = `
    <style>
      .mg-person{display:flex;align-items:center;gap:12px}
      .mg-person strong,.mg-person small{display:block;max-width:300px;white-space:normal;overflow-wrap:anywhere}
      .mg-initial{background:#eeeaff;color:#633be2;border-radius:50%;width:38px;height:38px;display:grid;place-items:center;font-weight:700;flex:none}
      .mg-userbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:16px}
      .mg-userbar input{width:auto;flex:1 1 230px;min-width:0}
      .mg-userpages{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:16px}
      .mg-userdetail{max-width:min(460px,92vw);width:100%;overflow-wrap:anywhere}
      .mg-userdetail dl{display:grid;grid-template-columns:auto 1fr;gap:14px;font-size:15px}
      .mg-userdetail dd{margin:0;text-align:right}
      .mg-userdetail input{width:100%;display:block;margin-top:8px}
      .mg-userdetail h2{margin-top:0}
      .mg-userdetail [role=alert]{color:#ab2345}
      .mg-userpages>div{display:flex;gap:8px}
      @media(max-width:650px){.mg-person small,.mg-person strong{max-width:165px}.mg-userbar input{flex-basis:100%}}
    </style>
    <form class="toolbar mg-userbar" role="search">
      <input type="search" autocomplete="off" placeholder="Tìm theo tên hoặc email" aria-label="Tìm theo tên hoặc email" maxlength="254">
      <button type="submit" class="primary">Tìm kiếm</button>
      <button type="reset" class="secondary">Xóa lọc</button>
      <button type="button" class="secondary" data-add-customer>Thêm khách hàng</button>
    </form>
    <p id="customer-capability" class="muted" hidden></p>
    <div role="status" aria-live="polite" class="muted"></div>
    <div class="table-wrap" style="overflow-x:auto"><table aria-label="Danh sách người dùng">
      <thead><tr><th>Người dùng</th><th>Vai trò</th><th>Email</th><th>Đơn mẫu</th><th>Ngày tạo</th><th>Thao tác</th></tr></thead>
      <tbody></tbody>
    </table></div>
    <div class="mg-userpages"></div>
    <dialog aria-labelledby="mg-user-title" class="mg-userdetail"></dialog>`
  const find = selector => host.querySelector(selector)
  const form = find('form'), search = find('input'), message = find('[role=status]')
  const rows = find('tbody'), pages = find('.mg-userpages'), dialog = find('dialog'), table = find('.table-wrap')
  const capabilityStatus=find('#customer-capability')
  const limit = 20
  let accountWrites=false
  let query = '', offset = 0, serial = 0, timer
  async function call(method,body) {
    const {data:{session}}=await db.auth.getSession()
    if(!session?.access_token)throw Error('Phiên đăng nhập đã hết hạn.')
    const response=await fetch('/api/customers',{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify(body)})
    const result=await response.json()
    if(!response.ok||!result.ok)throw Error(result.message||'Chưa lưu được thay đổi.')
  }
  function formDialog(titleText,body,action) {
    dialog.innerHTML=`<h2 id="mg-user-title"></h2><form>${body}<p role="alert"></p>
      <div class="mg-userpages"><button type="button" class="secondary">Hủy</button><button type="submit" class="primary">Xác nhận</button></div></form>`
    dialog.querySelector('h2').textContent=titleText
    const form=dialog.querySelector('form'),error=form.querySelector('[role=alert]'),[cancel,submit]=form.querySelectorAll('button')
    cancel.onclick=()=>dialog.close()
    dialog.oncancel=null
    form.onsubmit=async e=>{
      e.preventDefault()
      cancel.disabled=submit.disabled=true;error.textContent=''
      dialog.oncancel=ev=>ev.preventDefault()
      try{await action(form.elements);form.reset();dialog.close();if(root.contains(host))await load()}
      catch(e){error.textContent=e.message||'Không hoàn tất được yêu cầu.'}
      finally{dialog.oncancel=null;cancel.disabled=submit.disabled=false}
    }
    if(!dialog.open)dialog.showModal()
  }
  const addCustomer=find('[data-add-customer]')
  addCustomer.disabled=true
  capabilityStatus.hidden=false
  capabilityStatus.textContent='Đang kiểm tra quyền thêm và xóa tài khoản…'
  addCustomer.onclick=()=>formDialog('Thêm khách hàng',
    '<label>Tên hiển thị<input name="name" maxlength="50" required></label><label>Email<input name="email" type="email" maxlength="254" autocomplete="off" required></label><label>Mật khẩu tạm<input name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><p class="muted">Không gửi thư tự động. Chỉ tạo cho khách đồng ý và chia sẻ mật khẩu qua kênh an toàn.</p>',
    async f=>{await call('POST',{name:f.namedItem('name').value,email:f.email.value,password:f.password.value});notify('Đã tạo tài khoản khách hàng.')})
  function removeCustomer(row){
    formDialog('Xóa tài khoản khách hàng',
      '<p>Tài khoản sẽ không đăng nhập được. Không thể dùng thao tác này với quản trị viên hoặc khách còn đơn mẫu. Gõ <strong>XÓA</strong> để xác nhận.</p><label>Xác nhận<input name="confirm" required maxlength="3" autocomplete="off"></label>',
      async f=>{await call('DELETE',{id:row.id,confirm:f.confirm.value.trim()});notify('Đã gỡ tài khoản khách hàng.')})
    const desc=dialog.querySelector('form p')
    desc.prepend(document.createTextNode(address(row)+'. '))
  }
  function details(row) {
    const title = el('h2', 'Chi tiết tài khoản')
    title.id = 'mg-user-title'
    const facts = el('dl')
    const pairs = [['Tên hiển thị', display(row)], ['Đăng nhập', address(row)], ['Vai trò', role(row)], ['Xác thực', status(row)], ['Ngày tạo', date(row.created_at)], ['Đơn mẫu', row.orders ?? 0]]
    for (const [label, value] of pairs) facts.append(el('dt', label, 'muted'), el('dd', value))
    const editor = el('form')
    const close = button('Đóng', () => dialog.close())
    const controls = el('div', null, 'mg-userpages')
    controls.append(close)
    dialog.replaceChildren(title, facts, editor)
    dialog.oncancel = null
    if (!row.admin && row.id !== user.id) {
      const label = el('label', 'Tên hiển thị mới')
      const field = el('input')
      field.required = true
      field.maxLength = 50
      field.value = row.name || ''
      label.append(field)
      const submit = el('button', 'Lưu thay đổi', 'primary')
      submit.type = 'submit'
      submit.disabled = true
      controls.append(submit)
      if(!row.orders && accountWrites)controls.append(button('Xóa tài khoản',()=>removeCustomer(row)))
      const alert = el('p')
      alert.setAttribute('role', 'alert')
      editor.append(label, alert)
      field.oninput = () => {
        alert.textContent = ''
        submit.disabled = !field.value.trim() || field.value.trim() === (row.name || '')
      }
      editor.onsubmit = async event => {
        event.preventDefault()
        const name = field.value.trim()
        if (!name || submit.disabled || name.length > 50) return
        submit.disabled = close.disabled = field.disabled = true
        submit.textContent = 'Đang lưu…'
        dialog.oncancel = e => e.preventDefault()
        try {
          const { data, error } = await db.rpc('maygo_user_name', { p_id: row.id, p_name: name })
          if (error || data !== true) throw Error()
          dialog.close()
          if (!root.contains(host)) return
          notify('Đã cập nhật tên hiển thị.')
          await load()
        } catch {
          alert.textContent = 'Chưa lưu được tên. Hãy thử lại.'
        } finally {
          dialog.oncancel = null
          submit.disabled = close.disabled = field.disabled = false
          submit.textContent = 'Lưu thay đổi'
        }
      }
    }
    editor.append(controls)
    dialog.showModal()
  }
  function render(row) {
    const tr = el('tr'), person = el('div', null, 'mg-person'), info = el('div')
    info.append(el('strong', display(row)), el('small', address(row), 'muted'))
    const letter = Array.from((row.name || row.email || '?').trim())[0] || '?'
    person.append(el('span', letter.toUpperCase(), 'mg-initial'), info)
    const actions = el('div', null, 'record-actions')
    const editable=!row.admin && row.id!==user.id
    const open = button(editable?'Sửa':'Chi tiết', () => details(row))
    open.setAttribute('aria-label', (editable?'Sửa ':'Chi tiết ')+address(row))
    actions.append(open)
    if(editable){
      const remove=button('Xóa',()=>removeCustomer(row))
      remove.setAttribute('aria-label','Xóa '+address(row))
      remove.dataset.customerDelete=Number(row.orders)>0?'orders':'available'
      updateDeleteButton(remove)
      actions.append(remove)
    }
    for (const item of [person, el('span', role(row), row.admin ? 'badge' : ''), status(row), row.orders ?? 0, date(row.created_at), actions]) {
      const td = el('td')
      td.append(item)
      tr.append(td)
    }
    rows.append(tr)
  }
  async function load() {
    const current = ++serial
    message.textContent = 'Đang tải danh sách người dùng…'
    table.hidden=true
    rows.replaceChildren()
    pages.replaceChildren()
    try {
      const { data, error } = await db.rpc('maygo_users', { p_search: query, p_offset: offset })
      if (current !== serial || !root.contains(host)) return
      if (error || !Array.isArray(data?.rows)) throw Error()
      const total = Number(data.total)
      if (!data.rows.length && offset > 0) {
        offset = 0
        return load()
      }
      message.textContent = total ? '' : query ? 'Không tìm thấy người dùng phù hợp.' : 'Chưa có người dùng.'
      data.rows.forEach(render)
      table.hidden=!data.rows.length
      if (!total) return
      pages.append(el('span', (offset + 1) + '–' + (offset + data.rows.length) + ' trong ' + total + ' người dùng', 'muted'))
      if (total <= limit) return
      const nav = el('div')
      const prev = button('Trang trước', () => { offset -= limit; load() })
      const next = button('Trang sau', () => { offset += limit; load() })
      prev.disabled = !offset
      next.disabled = offset + limit >= total
      nav.append(prev, next)
      pages.append(nav)
    } catch {
      if (current !== serial || !root.contains(host)) return
      message.textContent = 'Không tải được danh sách người dùng. '
      message.append(button('Thử lại', load))
    }
  }
  function filter() {
    clearTimeout(timer)
    if (!root.contains(host)) return
    query = search.value.trim()
    offset = 0
    load()
  }
  form.onsubmit = e => { e.preventDefault(); filter() }
  form.onreset = e => { e.preventDefault(); search.value = ''; filter(); search.focus() }
  search.oninput = () => { clearTimeout(timer); timer = setTimeout(filter, 320) }
  function updateDeleteButton(button){
   const hasOrders=button.dataset.customerDelete==='orders'
   button.disabled=hasOrders||!accountWrites
   button.title=hasOrders?'Khách còn đơn mẫu':!accountWrites?'Chưa xác nhận được quyền thêm và xóa':''
  }
  async function loadCapabilities(){
   let failure=false
   try{
    const {data:{session}}=await db.auth.getSession()
    if(!session?.access_token)throw Error()
    const r=await fetch('/api/customers?capability=1',{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store',signal:AbortSignal.timeout?.(10000)})
    if(!r.ok)throw Error()
    accountWrites=(await r.json()).accountWrites===true
   } catch {failure=true}
   if(!host.isConnected)return
   addCustomer.disabled=!accountWrites
   host.querySelectorAll('button[data-customer-delete]').forEach(updateDeleteButton)
   capabilityStatus.hidden=accountWrites
   if(!accountWrites)capabilityStatus.textContent=failure?'Chưa kiểm tra được quyền thêm và xóa. Bấm Làm mới để thử lại.':'Máy chủ chưa bật thêm và xóa tài khoản. Vẫn có thể xem và sửa tên.'
  }
  await Promise.all([load(),loadCapabilities()])
  if(host.isConnected&&accountWrites&&new URLSearchParams(location.hash.split('?')[1]).get('add')==='1')addCustomer.click()
}

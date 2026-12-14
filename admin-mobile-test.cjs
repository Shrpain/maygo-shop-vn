const assert=require('node:assert/strict')
const fs=require('node:fs')
const {JSDOM}=require('jsdom')
;(async()=>{
 const dom=new JSDOM('<main id="content"></main>',{runScripts:'outside-only'})
 const w=dom.window,root=w.document.querySelector('#content')
 w.eval(fs.readFileSync('public/admin-mobile.js','utf8'))
 for(const headings of [['Sản phẩm','Giá bán','Thao tác'],['Mã đơn','Khách hàng','Thao tác'],['Người dùng','Vai trò','Thao tác']]){
  root.innerHTML='<div class="table-wrap"><table><thead><tr>'+headings.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody><tr><td>Tên</td><td>Chi tiết</td><td><button>Sửa</button></td></tr></tbody></table></div>'
  await new Promise(resolve=>setImmediate(resolve))
  assert(root.querySelector('table').hasAttribute('data-mobile-cards'))
  assert.deepEqual(Array.from(root.querySelectorAll('td'),v=>v.dataset.col),headings)
  assert(root.querySelector('td[data-actions] button'))
 }
 const css=fs.readFileSync('public/admin.css','utf8')
 assert.match(css,/max-width:720px/)
 assert.match(css,/repeat\(3,minmax\(0,1fr\)\)/)
 assert.match(css,/max-height:90dvh!important/)
 dom.window.close()
 console.log('Mobile admin table cards, actions and responsive rules passed')
})()

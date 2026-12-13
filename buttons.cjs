const {chromium}=require('playwright'),assert=require('node:assert/strict')
async function run(width){
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'})
const p=await browser.newPage({viewport:{width,height:820},permissions:['clipboard-read','clipboard-write']})
let admin=false,profile=[],cart=[{items:{1:1}}],orders=[],errors=[],clicks=0
p.setDefaultTimeout(3500)
p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
const base='https://local.test',user={id:'user',email:'test@example.com',email_confirmed_at:'2026-01-01',user_metadata:{name:'Tester'}}
const session={user,access_token:'mock',refresh_token:'test',expires_in:3600,token_type:'bearer'}
await p.route('**/*',async r=>{
const req=r.request(),u=new URL(req.url()),x=u.pathname,body=req.postDataJSON?.bind(req),json=(json,status=200)=>r.fulfill({json,status,headers:{'access-control-allow-origin':'*'}})
if(u.origin===base){
if(x==='/api/sync')return json({skip:true})
if(x==='/api/config')return json({url:'https://example.supabase.co',key:'mock'})
if(x==='/api/supplier')return admin?json(u.search?{admin:true}:{products:[{name:'Test',price:123,stock:2}]}):json({},403)
return r.fulfill({path:'public/'+(x==='/'?'index.html':x.slice(1)+(x.includes('.')?'':'.html'))})
}
if(x.endsWith('/products'))return json([{"id":0,"name":"Netflix Premium","icon":"netflix","category":1,"price":79000,"months":1,"active":true},{"id":1,"name":"Spotify Premium","icon":"spotify","category":1,"price":39000,"months":1,"active":true},{"id":2,"name":"ChatGPT Plus","icon":"openai","category":2,"price":499000,"months":1,"active":true},{"id":3,"name":"Canva Pro","icon":"canva","category":3,"price":159000,"months":12,"active":true},{"id":4,"name":"YouTube Premium","icon":"youtube","category":1,"price":69000,"months":1,"active":true},{"id":5,"name":"Duolingo Super","icon":"duolingo","category":4,"price":299000,"months":12,"active":true},{"id":6,"name":"Grammarly Pro","icon":"grammarly","category":4,"price":199000,"months":1,"active":true},{"id":7,"name":"Notion Plus","icon":"notion","category":2,"price":249000,"months":1,"active":true}])
if(x.endsWith('/maygo_overview'))return json({users:4,products:8,active:8,orders:0,pending:0,recent:[]})
if(x.endsWith('/user'))return json(user)
if(x.endsWith('/token')||x.endsWith('/verify'))return json(session)
if(x.endsWith('/signup'))return json({...user,email_confirmed_at:null})
if(x.endsWith('/profiles')){if(req.method()==='POST')profile=[body()];return json(profile)}
if(x.endsWith('/orders')){if(req.method()==='POST')orders.push({...body(),created_at:'2026-01-01'});return json(orders)}
if(x.endsWith('/carts')){if(req.method()==='POST')cart=[body()];return json(cart)}
return json({})
})
const l=s=>p.locator(s),click=async s=>{clicks++;await l(s).first().click()},txt=s=>click('text='+s),fill=(s,v)=>l('[name='+s+']').fill(v),show=s=>l(s).first().waitFor(),go=async x=>{await p.goto(base+x);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+x)}
try{
await p.clock.install();await go('/');await show('article')
await click('#guide');await click('[aria-label=Đóng]');await click('section button');await click('#basket');await txt('Tiếp tục mua sắm')
for(const [i,n] of [8,3,2,1,2,8].entries()){await click('#tabs button:nth-child('+((i%5)+1)+')');assert.equal(await l('article').count(),n)}
await l('#q').fill('spotify');assert.equal(await l('article').count(),1);await l('#q').fill('xxxxx');await txt('Không tìm thấy');await l('#q').fill('')
for(const [i,n] of [[1,'Spotify'],[2,'ChatGPT'],[0,'Netflix']]){await l('#sort').selectOption({index:i});assert((await l('article h3').first().textContent()).includes(n))}
for(let i=1;i<=8;i++){await click('article:nth-child('+i+') .add');await click('[aria-label=Giảm]');await txt('Tiếp tục mua sắm')}
await click('.add');await click('[aria-label=Tăng]');assert.equal(await l('#box strong').textContent(),'158.000đ')
await click('#order');await txt('Sao chép đơn');await show('text=Đã sao chép');await txt('Chỉnh sửa giỏ hàng');await click('#order');await txt('Lưu đơn mẫu')
await show('form');await txt('Quên mật khẩu');await fill('email',user.email);await click('form button');await show('details');await txt('Về đăng nhập');await txt('Gửi lại email xác nhận');await fill('email',user.email);await click('form button');await show('details');assert(await l('#resendMail').isDisabled());await p.clock.runFor(61000);await click('#resendMail');await show('text=Đã gửi yêu cầu');await click('nav a[href="/register"]')
await fill('nickname','Tester');await fill('email',user.email);await fill('password','Testing123');await fill('confirm','Testing124');await click('form button');await show('text=Mật khẩu nhập lại chưa khớp')
await fill('confirm','Testing123');await click('form button');await click('summary');await fill('otp','123456');await click('form button');await show('article')
await show('#summary')
assert.equal(await l('#num').textContent(),'3')
assert((await l('#summary').inputValue()).includes('197.000đ'))
await click('[aria-label=Đóng]')
await click('.add');await click('#order');await txt('Lưu đơn mẫu');await show('text=Đã lưu trong hồ sơ');await click('[aria-label=Đóng]');await click('#memberLink');await click('#historyList summary');await show('#historyList p');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:'../profile'+width+'.png',fullPage:true});assert.equal(p.url(),base+'/account');await fill('nickname','New');await txt('Lưu hồ sơ');await show('text=Đã lưu hồ sơ');await txt('Đổi mật khẩu');await fill('password','Testing123');await fill('confirm','Testing123');await txt('Lưu mật khẩu mới');await txt('Về hồ sơ');await click('#out');await show('input[name=email]');await txt('Về cửa hàng');await show('article');assert.equal(await l('#num').textContent(),'0');await click('#memberLink');await show('form')
await fill('email',user.email);await fill('password','Testing123');await click('form button');await show('article')
assert.equal(await l('#num').textContent(),'4');await go('/admin');await show('#out');assert.equal(await l('a[href="/admin"]').count(),0)
admin=true;await p.reload();await txt('Trang quản trị');await click('nav [href="#supplier"]');await show('text=Còn 2');await click('[aria-label="Hồ sơ và đăng xuất"]');await txt('Về cửa hàng');await show('article')
assert.deepEqual(errors,[]);console.log(width,'PASS',clicks)
} catch(e){console.log(width,clicks,p.url(),e.message.slice(0,390),(await p.locator('body').innerText()).slice(-180));process.exitCode=1}finally{await browser.close()}
}
Promise.all([run(390),run(1366)])

const assert=require('node:assert/strict')
const fs=require('node:fs')
const nodePath=process.env.PGLITE_TEST_PATH||'@electric-sql/pglite'
const {PGlite}=require(nodePath)
;(async()=>{
const db=new PGlite()
const admin='20000000-1111-2222-3333-000000000001',customer='20000000-1111-2222-3333-000000000002'
try{
 await db.exec(`create role anon; create role authenticated;
 create schema auth; grant usage on schema auth to authenticated, anon;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,created_at timestamptz default now(),email_confirmed_at timestamptz,deleted_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`)
 for(const file of ['202612130001_base','202612130002_admin','202612130003_supplier','202612130004_sync','202612130005_admin_categories','202612130006_admin_crud'])await db.exec(fs.readFileSync('supabase/migrations/'+file+'.sql','utf8'))
 await db.query("insert into auth.users(id,email) values($1,'admin@example.com'),($2,'customer@example.com')",[admin,customer])
 await db.query('insert into maygo_private.managers(id) values($1)',[admin])
 await db.query('insert into public.carts(user_id,items) values($1,\'{"1":2}\')',[customer])
 const one=async (s,a)=>Object.values((await db.query(s,a)).rows[0])[0]
 const set=async id=>{await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])}
 await db.exec('set role anon')
 await assert.rejects(db.query('select public.maygo_admin_product_delete(1)'),{code:'42501'})
 assert.equal(await one('select count(*)::int from public.categories'),4)
 await db.exec('reset role')
 await set(customer)
 for(const s of ["select public.maygo_admin_product_delete(1)","select public.maygo_admin_order_write(null, null, 'pending','x',null,null)","select public.maygo_admin_order_delete(null,null,null)","select public.maygo_admin_customer(null,true)"])await assert.rejects(db.query(s),{code:'42501'})
 const addCategory="insert into public.categories(name,sort_order) values('QA Cat',80) returning id"
 await assert.rejects(db.query(addCategory),{code:'42501'})
 assert.equal((await db.query("update public.categories set name='Denied' where id=1")).affectedRows,0)
 assert.equal((await db.query("delete from public.categories where id=1")).affectedRows,0)
 await db.exec('reset role')
 await set(admin)
 const category=await one(addCategory)
 assert(category>4)
 assert.equal(await one("update public.categories set name='QA Edited' where id=$1 returning name",[category]),'QA Edited')
 assert.equal(await one("update public.products set category=$1 where id=1 returning category",[category]),category)
 await assert.rejects(db.query('delete from public.categories where id=$1',[category]),err=>['23001','23503'].includes(err.code))
 await db.query('update public.products set category=1 where id=1')
 assert.equal(await one('delete from public.categories where id=$1 returning id',[category]),category)
 assert.equal(await one('select public.maygo_admin_customer($1,true)',[admin]),false)
 assert.equal(await one('select public.maygo_admin_customer($1,true)',[customer]),true)
 const order=await one("select public.maygo_admin_order_write(null,$1,'pending','Đơn thử',null,null)",[customer])
 assert.equal(await one('select public.maygo_admin_customer($1,true)',[customer]),false)
 assert.equal(await one("select public.maygo_admin_order_write($1,null,'reviewed','Đơn sửa','pending','Đơn thử')",[order]),order)
 await assert.rejects(db.query("select public.maygo_admin_order_delete($1,'pending','Đơn thử')",[order]),{code:'40001'})
 assert.equal(await one("select public.maygo_admin_order_delete($1,'reviewed','Đơn sửa')",[order]),true)
 assert.equal(await one('select public.maygo_admin_product_delete(1)'),true)
 await db.exec('reset role')
 assert.deepEqual(await one('select items from public.carts where user_id=$1',[customer]),{})
 assert.equal(await one('select count(*)::int from public.products where id=1'),0)
 console.log('Admin CRUD migration, RLS denial, stale order guard, and cart cleanup passed')
}finally{await db.close()}
})()

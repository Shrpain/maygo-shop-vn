const fragment=new URLSearchParams(location.hash.slice(1))
const queryParams=new URLSearchParams(location.search)
const callbackType=fragment.get('type')||queryParams.get('type')
const recoveryLink=callbackType==='recovery'
const authLinkError=fragment.has('error')||queryParams.has('error')||queryParams.has('link_error')
const incoming=fragment.has('access_token')||queryParams.has('token_hash')||queryParams.has('code')
function rejectLink(){
 location.replace('/login?link_error=1')
 return new Promise(()=>{})
}
const ready=fetch('/api/config',{cache:'no-store'}).then(async r=>{
 if(!r.ok)throw Error()
 if(authLinkError&&!queryParams.has('link_error'))return rejectLink()
 const {url,key}=await r.json()
 const db=window.supabase.createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}})
 if(incoming){
 const start=await db.auth.initialize()
 if(start.error)return rejectLink()
 if(queryParams.has('token_hash')){
 const token_hash=queryParams.get('token_hash')
 history.replaceState(null,'',location.pathname)
 if(!['signup','email','recovery'].includes(callbackType))return rejectLink()
 const verified=await db.auth.verifyOtp({token_hash,type:callbackType})
 if(verified.error||!verified.data.session)return rejectLink()
 }else if(queryParams.has('code')&&new URLSearchParams(location.search).has('code')){
 const result=await db.auth.exchangeCodeForSession(queryParams.get('code'))
 if(result.error||!result.data.session)return rejectLink()
 }else if(fragment.has('access_token')&&(!fragment.has('refresh_token')||location.hash.includes('access_token=')))return rejectLink()
 history.replaceState(null,'',location.pathname)
 }
 const {data:{session},error}=await db.auth.getSession()
 if(error)throw error
 let user=null
 if(session){
 const result=await db.auth.getUser()
 if(result.error){
 throw result.error
 }else user=result.data.user
 }
 if(incoming){
 if(!user?.email_confirmed_at||user.id!==session?.user?.id)return rejectLink()
 if(!recoveryLink)try{window.sessionStorage.setItem('maygoNotice','confirmed')}catch{}
 location.replace(recoveryLink?'/login?password':'/')
 return new Promise(()=>{})
 }
 let navigating=false
 function go(path){
 if(navigating)return
 navigating=true
 if(path==='/')try{window.sessionStorage.setItem('maygoNotice','welcome')}catch{}
 document.body.style.visibility='hidden'
 location.replace(path)
 }
 db.auth.onAuthStateChange((event,current)=>{
 if((current?.user?.id||null)!==(user?.id||null)){
 go(current?(event==='PASSWORD_RECOVERY'||window.resetInProgress?'/login?password':window.maygoLoginDestination==='/admin#users'?'/admin#users':'/'):'/login')
 }
 })
 window.addEventListener('pagehide',()=>{document.body.style.visibility='hidden'})
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 async function isAdmin(){
 if(!user)return false
 const {data:{session}}=await db.auth.getSession()
 if(session?.user.id!==user.id)return false
 const r=await fetch('/api/supplier?role=1',{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store'})
 if(r.status===403)return false
 if(!r.ok)throw Error()
 return (await r.json()).admin===true
 }
 return {db,user,isAdmin,go}
})

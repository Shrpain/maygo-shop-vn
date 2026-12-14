;(()=>{
 const root=document.querySelector('#content')
 if(!root)return
 function present(){
   for(const table of root.querySelectorAll('.table-wrap table')){
     const headings=Array.from(table.querySelectorAll('thead th'),th=>th.textContent.trim())
     if(!headings.length)continue
     table.dataset.mobileCards=''
     for(const row of table.tBodies[0]?.rows??[]){
       Array.from(row.cells).forEach((cell,i)=>{
         cell.dataset.col=headings[i]??''
         if(headings[i]==='Thao tác')cell.dataset.actions=''
       })
     }
   }
 }
 new MutationObserver(present).observe(root,{subtree:true,childList:true})
 present()
})()

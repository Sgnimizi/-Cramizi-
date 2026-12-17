/* One document and one active module; old event handlers are removed on every switch. */
(async()=>{
 const root=document.getElementById('app'),loading=document.getElementById('boot-status');
 try{
  const [banks,seed]=await Promise.all([CramiziAssets.text('banks'),CramiziAssets.text('seed')]);
  document.getElementById('review-banks').textContent=banks;
  document.getElementById('vocab-seed').textContent=seed;
  loading.remove();
  let mounted=null,kind='';
  function show(){
   const next=location.hash.startsWith('#/vocab/')?'vocab':'review';
   document.title='Cramizi · '+(next==='vocab'?'英语词汇与听写':({'c':'C语言复习','ai':'人工智能复习','psych':'心理复习','ethics':'思法复习'}[location.hash.split('/')[1]]||'Cramizi复习'));
   if(next===kind)return;
   if(mounted)mounted.dispose();
   document.getElementById('toast').classList.remove('show');
   root.replaceChildren();kind=next;
   mounted=next==='vocab'?window.mountCramiziVocab():window.mountCramiziReview();
   document.title='Cramizi · '+(next==='vocab'?'英语词汇与听写':({'c':'C语言复习','ai':'人工智能复习','psych':'心理复习','ethics':'思法复习'}[location.hash.split('/')[1]]||'Cramizi复习'));
  }
  window.addEventListener('hashchange',show);
  show();
  // Retire previous large cache workers, which are unnecessary for this single-file edition.
  if(location.protocol!=='file:'&&'serviceWorker' in navigator){
   navigator.serviceWorker.getRegistrations().then(registrations=>{
    const own=[new URL('./sw.js',location.href).href,new URL('./vocab/sw.js',location.href).href];
    for(const registration of registrations)if(own.includes(registration.active?.scriptURL||registration.waiting?.scriptURL))registration.unregister();
   }).catch(()=>{});
  }
 }catch(err){
  loading.innerHTML='<h1>页面暂时未能打开</h1><p>请使用最新版 Edge、Chrome 或手机系统浏览器重新打开这份完整 HTML 文件。</p>';
  console.error(err);
 }
})();

/* Each compressed resource is decoded only when the feature actually needs it. */
const CramiziAssets=(()=>{
 const pending=new Map(),urls=new Map();
 async function bytes(name){
  if(!pending.has(name))pending.set(name,(async()=>{
   const el=document.getElementById('asset-'+name);if(!el)throw Error('内置资源不存在：'+name);
   const zip=await JSZip.loadAsync(el.textContent.trim(),{base64:true});
   return zip.file('data').async('uint8array');
  })());
  return pending.get(name);
 }
 const text=async name=>new TextDecoder().decode(await bytes(name));
 const json=async name=>JSON.parse(await text(name));
 function base64(data){let value='';for(let i=0;i<data.length;i+=32768)value+=String.fromCharCode(...data.subarray(i,i+32768));return btoa(value)}
 async function url(name,type='application/javascript'){
  if(!urls.has(name))urls.set(name,URL.createObjectURL(new Blob([await bytes(name)],{type})));
  return urls.get(name);
 }
 async function download(name,filename,type){
  const href=await url(name,type),a=document.createElement('a');a.href=href;a.download=filename;
  document.body.append(a);a.click();a.remove();
 }
 let englishReady,ocrReady;
 async function english(){
  if(!englishReady)englishReady=(async()=>{
   CramiziAssets.englishCoreURL=await url('speech-core');
   if(typeof meSpeak==='undefined'){
    const s=document.createElement('script');s.textContent=await text('speech-main');document.head.append(s);s.remove();
   }
   const voice='data:application/json;base64,'+base64(await bytes('speech-voice'));
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('内置语音初始化超时，请重试')),20000);
    meSpeak.loadVoice(voice,(ok,message)=>{clearTimeout(timer);ok?resolve():reject(Error('内置英语语音加载失败：'+message))});
   });
  })().catch(err=>{englishReady=null;throw err});
  return englishReady;
 }
 async function ocrOptions(){
  if(!ocrReady)ocrReady=(async()=>{
   const [core,eng,chi,worker,main]=await Promise.all([
    text('ocr-core'),bytes('ocr-eng'),bytes('ocr-chi'),text('ocr-worker'),text('ocr-main')
   ]);
   if(typeof Tesseract==='undefined'){
    const s=document.createElement('script');s.textContent=main;document.head.append(s);s.remove();
   }
   const prefix='const bundledLanguages='+JSON.stringify({'eng.traineddata':base64(eng),'chi_sim.traineddata':base64(chi)})+';const nativeFetch=self.fetch.bind(self);self.fetch=(request,options)=>{const u=typeof request==="string"?request:request.url;const key=u.split("/").pop();if(bundledLanguages[key]){const binary=atob(bundledLanguages[key]);return Promise.resolve(new Response(Uint8Array.from(binary,c=>c.charCodeAt(0)),{status:200}))}return nativeFetch(request,options)};\n';
   const workerPath=URL.createObjectURL(new Blob([prefix,core,'\n;',worker],{type:'application/javascript'}));
   return {workerPath,workerBlobURL:false,corePath:'https://cramizi.invalid/embedded/tesseract-core-lstm.wasm.js',langPath:'https://cramizi.invalid/embedded',gzip:false,cacheMethod:'none'};
  })().catch(err=>{ocrReady=null;throw err});
  return ocrReady;
 }
 return{bytes,text,json,url,download,english,ocrOptions,logo:document.getElementById('brand-logo-data').textContent.trim()};
})();
window.CramiziAssets=CramiziAssets;

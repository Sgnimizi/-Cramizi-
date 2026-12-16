/* Bridge availability is checked at call time because ArkWeb attaches proxies after page creation. */
const ZhixuRuntime=(()=>{
 const bridge=()=>window.ZhixuNative||null;
 const get=key=>{const b=bridge();if(b&&typeof b.getItem==='function')return b.getItem(key);return localStorage.getItem(key)};
 const set=(key,value)=>{const b=bridge();if(b&&typeof b.setItem==='function'){if(b.setItem(key,value)===false)throw Error('设备存储失败');return}localStorage.setItem(key,value)};
 const pending=new Map();let seq=0;
 function request(method,args){const b=bridge();if(!b||typeof b[method]!=='function')return Promise.reject(Error('原生接口尚未就绪'));const id='r'+Date.now()+(++seq);return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{pending.delete(id);reject(Error('操作超时，请重试'))},120000);pending.set(id,{resolve,reject,timeout,kind:method==='speak'?'speech':method});try{b[method](id,...args)}catch(e){clearTimeout(timeout);pending.delete(id);reject(e)}})}
 window.ZhixuNativeResult=(id,ok,payload)=>{const task=pending.get(id);if(!task)return;pending.delete(id);clearTimeout(task.timeout);if(ok)task.resolve(payload);else task.reject(Error(String(payload||'系统操作未完成')))};
 const installed=()=>!!bridge();
 const download=(text,name)=>{const b=bridge();if(!b||typeof b.exportBackup!=='function')return false;b.exportBackup(String(text),name);return true};
 async function file(){const data=await request('selectFile',[]),binary=atob(data.base64),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));return new File([bytes],data.name||'import.json',{type:data.mime||'application/octet-stream'})}
 async function photo(){return request('selectPhoto',[])}
 const recognize=data=>request('recognizeImage',[data]);
 const speak=(text,lang,rate)=>request('speak',[text,lang,rate]);
 function cancelSpeech(){const b=bridge();if(b&&typeof b.stopSpeech==='function')b.stopSpeech();for(const[id,t]of pending){if(t.kind==='speech'){clearTimeout(t.timeout);t.resolve(false);pending.delete(id)}}}
 function register(api){window.ZhixuApp=api}
 return{get,set,request,installed,download,file,photo,recognize,speak,cancelSpeech,register};
})();

class CramiziModuleScope {
 constructor(){this.alive=true;this.listeners=[]}
 on(target,type,handler,options){target.addEventListener(type,handler,options);this.listeners.push([target,type,handler,options])}
 dispose(){this.alive=false;for(const [target,type,handler,options]of this.listeners)target.removeEventListener(type,handler,options);this.listeners=[]}
}

/* Browser-local file parsers, OCR and speech. No images or vocabulary are sent to a remote service. */
const VocabIO=(()=>{
const E=VocabEngine;
async function readFile(file,defaults={}){
 const ext=file.name.split('.').pop().toLowerCase();if(file.size>20*1024*1024)throw Error('文件过大，请拆成20MB以内的词表');
 if(ext==='xlsx'||ext==='docx'){
  const zip=await JSZip.loadAsync(file);if(zip.file(/./).reduce((n,f)=>n+(f._data?.uncompressedSize||0),0)>60000000)throw Error('解压后文件过大，请精简词表');const parser=new DOMParser();
  if(ext==='xlsx'){
   let shared=[];if(zip.file('xl/sharedStrings.xml')){const doc=parser.parseFromString(await zip.file('xl/sharedStrings.xml').async('string'),'application/xml');shared=[...doc.getElementsByTagName('si')].map(n=>[...n.getElementsByTagName('t')].map(t=>t.textContent).join(''))}
   const wb=parser.parseFromString(await zip.file('xl/workbook.xml').async('string'),'application/xml'),rels=parser.parseFromString(await zip.file('xl/_rels/workbook.xml.rels').async('string'),'application/xml');let out=[];
   for(const sheet of wb.getElementsByTagName('sheet')){
    const id=sheet.getAttribute('r:id'),rel=[...rels.getElementsByTagName('Relationship')].find(r=>r.getAttribute('Id')===id);if(!rel)continue;let target=rel.getAttribute('Target');target=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');
    const f=zip.file(target);if(!f)continue;const xml=parser.parseFromString(await f.async('string'),'application/xml');const rows=[...xml.getElementsByTagName('row')].map(r=>{const cells=[];for(const c of r.getElementsByTagName('c')){const ref=c.getAttribute('r')||'A1',letters=ref.replace(/\d/g,'');let index=0;for(const ch of letters)index=index*26+ch.charCodeAt(0)-64;const v=c.getElementsByTagName('v')[0]?.textContent||'',inline=[...c.getElementsByTagName('t')].map(t=>t.textContent).join('');cells[index-1]=c.getAttribute('t')==='s'?shared[Number(v)]||'':inline||v}return Array.from({length:cells.length},(_,i)=>cells[i]||'')});out.push(...E.rowsToEntries(rows,{...defaults,unit:sheet.getAttribute('name')||defaults.unit}));
   }return out;
  }
  const f=zip.file('word/document.xml');if(!f)throw Error('DOCX中没有正文');const xml=parser.parseFromString(await f.async('string'),'application/xml'),tables=[...xml.getElementsByTagName('w:tbl')];if(tables.length)return tables.flatMap(t=>E.rowsToEntries([...t.getElementsByTagName('w:tr')].map(r=>[...r.getElementsByTagName('w:tc')].map(c=>[...c.getElementsByTagName('w:t')].map(x=>x.textContent).join(''))),defaults));
  return E.parseText([...xml.getElementsByTagName('w:p')].map(p=>[...p.getElementsByTagName('w:t')].map(t=>t.textContent).join('')).join('\n'),defaults);
 }
 const bytes=await file.arrayBuffer();let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{text=new TextDecoder('gb18030').decode(bytes)}return E.parseText(text,defaults);
}
let worker=null,workerLang='',progressCallback=null,ocrBusy=false;
async function recognize(image,lang='eng+chi_sim',onProgress=()=>{}){
 if(typeof ZhixuRuntime!=='undefined'&&ZhixuRuntime.installed()){onProgress({status:'recognizing text',progress:.2});const result=await ZhixuRuntime.recognize(image);return{text:result,confidence:null}}
 if(!window.CramiziSingle&&location.protocol==='file:')throw Error('拍照识别请用网页服务打开：http://localhost:8765/vocab/。文件双击模式可正常背词、导词和听写。');
 if(ocrBusy)throw Error('正在识别上一张图片，请稍候');ocrBusy=true;progressCallback=onProgress;
 try{
  if(worker&&workerLang!==lang){await worker.terminate();worker=null}
  if(!worker){if(window.CramiziSingle){const options=await CramiziAssets.ocrOptions();worker=await Tesseract.createWorker(lang,1,{...options,logger:m=>progressCallback?.(m)});workerLang=lang}}
  if(!worker){worker=await Tesseract.createWorker(lang,1,{workerPath:new URL('vendor/worker.min.js',location.href).href,corePath:new URL('vendor/',location.href).href,langPath:new URL('vendor/tessdata/',location.href).href,gzip:false,logger:m=>progressCallback?.(m)});workerLang=lang}
  await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});
  const r=await worker.recognize(image);return{text:r.data.text,confidence:r.data.confidence};
 }finally{ocrBusy=false;progressCallback=null}
}
let fallbackPromise=null;
function prepareEnglish(){
 if(fallbackPromise)return fallbackPromise;
 if(window.CramiziSingle)return CramiziAssets.english();
 fallbackPromise=new Promise((resolve,reject)=>{
  if(location.protocol==='file:'){reject(Error('当前系统缺少英语语音，请用网页服务打开以启用内置英语：http://localhost:8765/vocab/'));return}
  const timeout=setTimeout(()=>reject(Error('内置英语加载超时，请刷新后重试')),20000);
  const ready=()=>{meSpeak.loadVoice(new URL('vendor/mespeak/voices/en/en-us.json',location.href).href,(ok,message)=>{clearTimeout(timeout);if(ok)resolve();else reject(Error('内置英语语音加载失败：'+message))})};
  if(typeof meSpeak!=='undefined'){ready();return}
  const script=document.createElement('script');script.src='vendor/mespeak/mespeak.js';script.onload=ready;script.onerror=()=>{clearTimeout(timeout);reject(Error('内置英语文件无法加载，请保持网页包完整'))};document.head.append(script);
 });return fallbackPromise.catch(err=>{fallbackPromise=null;throw err});
}
class Speech{
 constructor(){this.token=0;this.timer=null;this.pending=null;this.utterance=null;this.fallback=null;this.audio=null;this.audioURL=null}
 voices(lang){return(typeof speechSynthesis!=='undefined'?speechSynthesis.getVoices():[]).filter(v=>v.lang.toLowerCase().startsWith(lang==='zh'?'zh':'en'))}
 async waitVoices(){if(typeof ZhixuRuntime!=='undefined'&&ZhixuRuntime.installed())return[];if(typeof speechSynthesis==='undefined'||typeof SpeechSynthesisUtterance==='undefined')throw Error('当前浏览器不支持朗读，请用Edge、Chrome或手机系统浏览器');for(let i=0;i<20&&!speechSynthesis.getVoices().length;i++)await new Promise(r=>setTimeout(r,100));return speechSynthesis.getVoices()}
 cancel(){this.token++;clearTimeout(this.timer);clearTimeout(this.fallback);if(typeof ZhixuRuntime!=='undefined'&&ZhixuRuntime.installed())ZhixuRuntime.cancelSpeech();if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel();if(typeof meSpeak!=='undefined')meSpeak.stop();if(this.audio){this.audio.pause();this.audio.src='';this.audio=null}if(this.audioURL){URL.revokeObjectURL(this.audioURL);this.audioURL=null}if(this.pending){this.pending(false);this.pending=null}this.utterance=null}
 async builtin(text,rate,token){
  await prepareEnglish();if(token!==this.token)return false;
  return new Promise((resolve,reject)=>{let settled=false;const done=ok=>{if(settled)return;settled=true;clearTimeout(this.fallback);this.pending=null;if(this.audioURL){URL.revokeObjectURL(this.audioURL);this.audioURL=null}resolve(ok)};this.pending=done;this.fallback=setTimeout(()=>{if(settled)return;settled=true;this.pending=null;reject(Error('英语音频没有完成，已暂停听写'))},30000);
   meSpeak.speak(text,{voice:'en/en-us',speed:Math.round(165*rate),rawdata:true},(ok,id,stream)=>{if(token!==this.token){done(false);return}if(!ok||!stream){clearTimeout(this.fallback);settled=true;this.pending=null;reject(Error('内置英语合成失败'));return}this.audioURL=URL.createObjectURL(new Blob([stream],{type:'audio/wav'}));this.audio=new Audio(this.audioURL);this.audio.onended=()=>done(true);this.audio.onerror=()=>{clearTimeout(this.fallback);settled=true;this.pending=null;reject(Error('音频播放失败，请点击试听后重试'))};this.audio.play().catch(()=>{clearTimeout(this.fallback);settled=true;this.pending=null;reject(Error('浏览器阻止了声音，请点击“先试听”允许音频播放后继续'))})});
  });
 }
 async speak(text,lang,rate=1,voiceURI=''){
  if(typeof ZhixuRuntime!=='undefined'&&ZhixuRuntime.installed()){this.cancel();const token=this.token;try{const ok=await ZhixuRuntime.speak(text,lang,rate);return token===this.token&&ok!==false}catch(err){if(lang==='en'&&token===this.token)return this.builtin(text,rate,token);throw err}}
  this.cancel();const token=this.token;if(lang==='en'&&(voiceURI==='builtin-en'||typeof speechSynthesis==='undefined'||typeof SpeechSynthesisUtterance==='undefined'))return this.builtin(text,rate,token);await this.waitVoices();if(token!==this.token)return false;const available=this.voices(lang);const voice=available.find(v=>v.voiceURI===voiceURI)||available.find(v=>v.localService)||available[0];if(lang==='en'&&(!voice||voiceURI==='builtin-en'))return this.builtin(text,rate,token);if(!voice)throw Error('系统没有可用的中文语音，请在系统语音设置中安装中文语音');
  return await new Promise((resolve,reject)=>{let ended=false;const done=ok=>{if(ended)return;ended=true;clearTimeout(this.fallback);this.pending=null;resolve(ok)};this.pending=done;const u=new SpeechSynthesisUtterance(text);this.utterance=u;u.lang=voice.lang;u.voice=voice;u.rate=rate;u.onend=()=>done(token===this.token);u.onerror=e=>{if(token!==this.token||['canceled','interrupted'].includes(e.error))done(false);else{ended=true;clearTimeout(this.fallback);this.pending=null;reject(Error('播报失败：'+e.error+'。请先试听系统语音。'))}};this.fallback=setTimeout(()=>{if(token!==this.token)return;ended=true;this.pending=null;speechSynthesis.cancel();reject(Error('语音没有完成，听写已暂停，请试听语音后继续。'))},Math.max(25000,text.length*350));speechSynthesis.speak(u)});
 }
 async delay(ms,onTick=()=>{}){const token=this.token;return await new Promise(resolve=>{const end=Date.now()+ms;const tick=()=>{if(token!==this.token){resolve(false);return}const left=Math.max(0,end-Date.now());onTick(Math.ceil(left/1000));if(left===0){this.pending=null;resolve(true)}else this.timer=setTimeout(tick,Math.min(200,left))};this.pending=resolve;tick()})}
}
return{readFile,recognize,Speech};
})();

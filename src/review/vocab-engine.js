/* Vocabulary parsing, answer comparison and review state, independent of the UI. */
const VocabEngine=(()=>{
const FIELDS=['book','unit','type','english','meaning','pos','phonetic','example','example_translation','accepted_answers','mnemonic','collocations'];
const norm=s=>String(s??'').normalize('NFKC').replace(/[’‘]/g,"'").replace(/[‐‑–—]/g,'-').trim().replace(/\s+/g,' ').toLowerCase();
const zh=s=>norm(s).replace(/\b(?:adj|adv|vt|vi|n|v|prep|pron|conj|int)\./g,'').replace(/[\s，,。.;；、:：()（）]/g,'');
function withoutPartOfSpeech(entry){
 const marker=String.raw`(?:adj|adv|ad|vt|vi|verb|noun|prep|pron|conj|interj|int|aux|art|num|det|modal|abbr|phr|n|v|a)\.`;
 const prefix=new RegExp('^\\s*(?:[（(]\\s*'+marker+'(?:\\s*[/,&]\\s*'+marker+')*\\s*[）)]|'+marker+'(?:\\s*[/,&]\\s*'+marker+')*)\\s*','i');
 const meaning=String(entry.meaning||'').split(/([；;\n])/).map(part=>{let previous;do{previous=part;part=part.replace(prefix,'')}while(part!==previous);return part}).join('');
 return {...entry,pos:'',meaning};
}
function idOf(e){let h=2166136261;for(const c of [e.book,e.unit,norm(e.english)].join('\u001f'))h=Math.imul(h^c.charCodeAt(0),16777619);return'vw-'+(h>>>0).toString(36)}
const cleanEntry=(v,defaults={})=>{const e={};for(const k of FIELDS)e[k]=String(v?.[k]??defaults[k]??'').trim().slice(0,k==='english'?250:k==='meaning'?2000:4000);e.english=e.english.replace(/^[“”"\s]+|[“”"\s]+$/g,'');e.book=e.book||'我的词书';e.unit=e.unit||'Unit 1';e.type=['word','phrase'].includes(e.type)?e.type:/\s/.test(e.english)?'phrase':'word';e.id=idOf(e);if(v?.source)e.source=String(v.source).slice(0,200);return e};
const headerMap={book:'book','词书':'book','词库':'book',unit:'unit','单元':'unit','词表':'unit',type:'type','类型':'type',english:'english',word:'english',name:'english','英文':'english','单词':'english','词汇':'english',meaning:'meaning',translation:'meaning',trans:'meaning','中文':'meaning','释义':'meaning','词义':'meaning',pos:'pos','词性':'pos',phonetic:'phonetic','音标':'phonetic',example:'example','例句':'example',example_translation:'example_translation','例句译文':'example_translation',accepted_answers:'accepted_answers','可接受答案':'accepted_answers',mnemonic:'mnemonic','助记':'mnemonic',collocations:'collocations','搭配':'collocations'};
function splitDelimited(text,delimiter){
 let rows=[],row=[],cell='',quote=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++}else if(quote||cell==='')quote=!quote;else cell+=c}
 else if(c===delimiter&&!quote){row.push(cell);cell=''}else if((c==='\r'||c==='\n')&&!quote){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell=''}else cell+=c}
 if(quote)throw Error('词表有未闭合的双引号，请检查CSV格式');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
function rowsToEntries(rows,defaults={}){
 if(!rows.length)return[];const keys=rows[0].map(x=>headerMap[norm(x).replace(/^\ufeff/,'')]),hasHeader=keys.includes('english');
 return rows.slice(hasHeader?1:0).filter(r=>r.some(x=>String(x).trim())).map((row,i)=>{
  let v={};if(hasHeader){row.forEach((s,j)=>{if(keys[j])v[keys[j]]=s})}else{v.english=row[0];v.meaning=row[1]||'';v.pos=row[2]||'';v.phonetic=row[3]||''}
  if(Array.isArray(v.meaning))v.meaning=v.meaning.join('；');const e=cleanEntry(v,defaults);e.row=i+(hasHeader?2:1);return e;
 });
}
function parseText(raw,defaults={}){
 let text=String(raw).replace(/^\ufeff/,'').trim();if(!text)return[];
 if(text.startsWith('{')||text.startsWith('[')){
  const x=JSON.parse(text),list=Array.isArray(x)?x:x.entries||x.words||x.state?.custom||x.custom;
  if(!Array.isArray(list))throw Error('JSON中没有找到entries或words词汇列表');
  return list.map(v=>cleanEntry({...v,english:v.english||v.word||v.name,meaning:v.meaning||v.translation||(Array.isArray(v.trans)?v.trans.join('；'):v.trans)},defaults));
 }
 const first=text.split(/\r?\n/)[0],csvFirst=first.split(',')[0].replace(/^"|"$/g,'').trim(),delimiter=first.includes('\t')?'\t':first.includes(',')&&(headerMap[norm(csvFirst)]||/^[A-Za-z][A-Za-z '\-./]*$/.test(csvFirst)||first.startsWith('"'))?',':null;
 if(delimiter)return rowsToEntries(splitDelimited(text,delimiter),defaults);
 return text.split(/\r?\n/).filter(x=>x.trim()).map((line,i)=>{
  line=line.replace(/^\s*\d+[.、)）:\s]+/,'').trim();
  let m=line.match(/^(.+?)\s*(?:\s[|｜]\s|\s[-—–]\s|\s*[:：]\s*)\s*(.*)$/);
  if(!m)m=line.match(/^([A-Za-z][A-Za-z '\-./]*?)\s*(?=\/?[\[\u4e00-\u9fff]|(?:n|v|adj|adv|vt|vi|prep|pron|conj)\.)[\s\S]*$/);
  let en,meaning;if(m&&m.length>2){en=m[1];meaning=m[2]}else{const at=line.search(/[\u4e00-\u9fff]/);if(at>0){en=line.slice(0,at).trim();meaning=line.slice(at)}else{en=line;meaning=''}}
  const e=cleanEntry({english:en,meaning},defaults);e.row=i+1;return e;
 });
}
const identity=e=>[e.book,e.unit,norm(e.english)].join('\u001f');
function dedupe(entries){const seen=new Set();return entries.filter(e=>{const k=identity(e);if(seen.has(k))return false;seen.add(k);return true})}
function valid(e){return!!e.english&&!!e.meaning&&/[a-z]/i.test(e.english)&&e.english.length<=250}
function answerMatch(entry,text,language='en'){
 if(!String(text).trim())return{status:'wrong',reason:'未作答'};
 if(language==='en'){const n=norm(text),answers=[entry.english,...String(entry.accepted_answers||'').split('|')].map(norm).filter(Boolean);return{status:answers.includes(n)?'correct':'wrong',reason:answers.includes(n)?'拼写匹配':'拼写与词表不符'}}
 const ans=zh(text),parts=String(entry.meaning).replace(/\([^)]*\)/g,'').split(/[；;\n]/).map(zh).filter(Boolean);
 return parts.includes(ans)||zh(entry.meaning)===ans?{status:'correct',reason:'与词表释义匹配'}:{status:'review',reason:'中文同义表达需人工核对'};
}
function numberedAnswers(text,total){
 const lines=String(text).replace(/^\ufeff/,'').split(/\r?\n/),result=Array(total).fill('');let sequential=0,seen=new Set();
 for(const line of lines){if(!line.trim())continue;const m=line.match(/^\s*(\d+)\s*[.、)）:：-]\s*(.*)$/);if(m){const i=Number(m[1])-1;if(i>=0&&i<total){if(seen.has(i))throw Error('答案中有重复编号 '+(i+1));result[i]=m[2].trim();seen.add(i)}}else{while(seen.has(sequential))sequential++;if(sequential<total){result[sequential]=line.trim();seen.add(sequential++)}}}return result;
}
const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const add=(date,n)=>{const[y,m,d]=date.split('-').map(Number);return day(new Date(y,m-1,d+n,12))};
const record=(s,id)=>s.records[id]||{reps:0,lapses:0,level:0,goodDays:[],wrong:false,favorite:false,due:null};
function grade(s,id,ok,today=day()){
 const r={...record(s,id),goodDays:[...(record(s,id).goodDays||[])]};r.reps++;r.last=today;r.lastCorrect=ok;
 if(ok){if(!r.goodDays.includes(today))r.goodDays.push(today);r.level=Math.min(4,r.goodDays.length);if(r.goodDays.length>=2)r.wrong=false;r.due=add(today,[1,3,7,14][Math.max(0,r.level-1)])}
 else{r.lapses++;r.level=0;r.goodDays=[];r.wrong=true;r.due=today}s.records[id]=r;return r;
}
const fresh=()=>({version:1,custom:[],overrides:{},records:{},active:null,dictation:null,history:[],settings:{book:'大学英语四级',unit:'',batch:10,autoSpeak:false,voiceEn:'',voiceZh:'',interval:5,repeat:1,rate:0.9,language:'en',order:'source',answerLanguage:'en'}});
function cleanState(raw,seed){
 if(!raw||raw.version!==1||!Array.isArray(raw.custom)||!raw.records||typeof raw.records!=='object')throw Error('词汇备份格式无效');if(raw.custom.length>20000)throw Error('单份词库最多20000词');
 const s=fresh();s.custom=dedupe(raw.custom.map(e=>cleanEntry(e)).filter(valid));s.settings={...s.settings,...raw.settings};
 s.settings.batch=[5,10,20,50].includes(s.settings.batch)?s.settings.batch:10;s.settings.interval=Math.min(120,Math.max(1,Number(s.settings.interval)||5));s.settings.repeat=[1,2,3].includes(Number(s.settings.repeat))?Number(s.settings.repeat):1;s.settings.rate=Math.min(1.5,Math.max(.5,Number(s.settings.rate)||.9));s.settings.language=s.settings.language==='zh'?'zh':'en';
 const ids=new Set([...seed,...s.custom].map(e=>e.id));
 for(const[id,r]of Object.entries(raw.records)){if(!ids.has(id)||!r||typeof r!=='object')continue;const rr={...record(s,id)};for(const k of ['reps','lapses','level']){if(!Number.isInteger(r[k])||r[k]<0||r[k]>1000000)throw Error('词汇学习记录数值不正确');rr[k]=r[k]}rr.level=Math.min(4,rr.level);rr.goodDays=Array.isArray(r.goodDays)?r.goodDays.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)).slice(-100):[];rr.wrong=!!r.wrong;rr.favorite=!!r.favorite;rr.due=typeof r.due==='string'?r.due:null;rr.last=typeof r.last==='string'?r.last:null;rr.lastCorrect=!!r.lastCorrect;s.records[id]=rr}
 for(const[id,e]of Object.entries(raw.overrides||{}))if(ids.has(id)){const v=cleanEntry(e);if(valid(v))s.overrides[id]={...v,id}}
 if(raw.active&&Array.isArray(raw.active.ids)&&raw.active.ids.length<=500&&raw.active.ids.every(id=>ids.has(id))&&Number.isInteger(raw.active.index)&&raw.active.index>=0&&raw.active.index<raw.active.ids.length){const a=raw.active;s.active={...a,stage:['learn','choice','spell','result'].includes(a.stage)?a.stage:'learn',revealed:!!a.revealed,results:a.results&&typeof a.results==='object'?a.results:{},misses:Array.isArray(a.misses)?a.misses.filter(id=>ids.has(id)):[],learnRatings:a.learnRatings&&typeof a.learnRatings==='object'?a.learnRatings:{}}}
 function dict(d){if(!d||!Array.isArray(d.entries)||d.entries.length<1||d.entries.length>500)return null;const entries=d.entries.map(e=>({...cleanEntry(e),id:String(e.id||idOf(e))}));if(!entries.every(valid))return null;return{...d,entries,phase:d.phase==='complete'?'complete':'paused',index:Math.min(entries.length,Math.max(0,Number(d.index)||0)),repeatIndex:0,config:{language:d.config?.language==='zh'?'zh':'en',answerLanguage:d.config?.answerLanguage==='zh'?'zh':'en',interval:Math.min(120,Math.max(1,Number(d.config?.interval)||5)),repeat:[1,2,3].includes(Number(d.config?.repeat))?Number(d.config.repeat):1,rate:Math.min(1.5,Math.max(.5,Number(d.config?.rate)||.9))},answers:Array.isArray(d.answers)?d.answers.map(x=>String(x).slice(0,2000)):[],grades:Array.isArray(d.grades)?d.grades:[],applied:!!d.applied}}
 s.dictation=dict(raw.dictation);s.history=Array.isArray(raw.history)?raw.history.slice(-20).map(dict).filter(Boolean):[];return s;
}
function choose(entries,s,count){const due=entries.filter(e=>{const r=record(s,e.id);return r.reps&&r.due&&r.due<=day()}).sort((a,b)=>Number(record(s,b.id).wrong)-Number(record(s,a.id).wrong));const unseen=entries.filter(e=>!record(s,e.id).reps);const rest=entries.filter(e=>!due.includes(e)&&!unseen.includes(e));return[...due,...unseen,...rest].slice(0,count)}
function shuffle(a){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
function choices(entry,pool){const ds=shuffle(pool.filter(e=>e.id!==entry.id&&e.meaning!==entry.meaning)).slice(0,3);return shuffle([entry,...ds]).map(e=>({id:e.id,meaning:e.meaning}))}
function csv(entries){const safe=s=>{s=String(s??'');if(/^[=+@]/.test(s))s="'"+s;return'"'+s.replaceAll('"','""')+'"'};return'\ufeff'+[FIELDS.join(','),...entries.map(e=>FIELDS.map(k=>safe(e[k])).join(','))].join('\r\n')}
return{FIELDS,norm,zh,withoutPartOfSpeech,cleanEntry,idOf,identity,valid,parseText,rowsToEntries,splitDelimited,dedupe,answerMatch,numberedAnswers,day,add,record,grade,fresh,cleanState,choose,shuffle,choices,csv};
})();
if(typeof module!=='undefined')module.exports=VocabEngine;

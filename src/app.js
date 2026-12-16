(() => {
'use strict';
const E=StudyEngine,BANK=JSON.parse(document.getElementById('question-bank').textContent),KEY='zhixu-ai-v1';
const Native=window.ZhixuNative||null;
const isNative=!!(Native&&typeof Native.getItem==='function'&&typeof Native.setItem==='function');
const store={
 get(key){return isNative?Native.getItem(key):localStorage.getItem(key);},
 set(key,value){if(isNative){const result=Native.setItem(key,value);if(result===false)throw Error('设备保存失败');}else localStorage.setItem(key,value);}
};
const Q=new Map(BANK.questions.map(q=>[q.id,q])),C=new Map(BANK.concepts.map(c=>[c.id,c]));
const root=document.getElementById('app'),overlay=document.getElementById('overlay');
let storageError=false,brokenBackup=null,state=E.fresh(),toastTimer,search='',filter='all',limit=35,lastSummary=null;
let route='home',routeId='',noteOpen=false,standalonePrompt=null,saveTimer;
const icons={
 book:'<path d="M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2Z"/><path d="M12 6v15M5 8c2-.3 3 0 4 1M15 9c1-1 2-1.3 4-1"/>',
 home:'<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3Z"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 wrong:'<path d="M6 3h13v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h1v18M11 9l5 5M16 9l-5 5"/>',
 leaf:'<path d="M20 3C10 2 3 7 4 13s8 10 13 4c3-4 3-10 3-14ZM5 19 16 8M10 14V9M10 14h5"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 11h18M7 15h3M14 15h3"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',back:'<path d="m15 5-7 7 7 7"/>',chevron:'<path d="m9 5 7 7-7 7"/>',
 check:'<path d="m5 12 4 4L20 5"/>',cross:'<path d="m6 6 12 12M18 6 6 18"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 settings:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="3" fill="currentColor" stroke="none"/>',
 search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
 shuffle:'<path d="M3 6h3l12 12h3M17 3l4 3-4 3M3 18h3l4-4M14 10l4-4h3M17 15l4 3-4 3"/>',
 refresh:'<path d="M20 10a8 8 0 1 0 0 5M20 4v6h-6"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
 upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/>',
 edit:'<path d="m15 4 5 5M4 20l1-6L16 3l5 5L10 19ZM4 20l6-1"/>',
 trophy:'<path d="M7 3h10v5c0 7-10 7-10 0ZM7 5H3v4c0 3 4 4 5 4M17 5h4v4c0 3-4 4-5 4M12 14v5M7 21h10"/>',
 shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Zm-4 9 3 3 5-6"/>',
 chart:'<path d="M4 3v18h17M8 16v-4M13 16V7M18 16v-7"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>'
};
const ic=(name,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.book}</svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rec=id=>E.record(state,id),typeName=t=>({choice:'单选题',judge:'判断题',essay:'简答题'}[t]);
const today=()=>E.dayKey(),stats=()=>E.stats(state,BANK),day=()=>E.planDay(state);
const action=(name,label,cls='btn',extra='')=>`<button class="${cls}" data-action="${name}" ${extra}>${label}</button>`;
const nav=(name,label,icon)=>`<button class="nav-link ${route===name||name==='bank'&&route==='quiz'?'active':''}" data-nav="${name}">${ic(icon)}<span>${label}</span>${name==='wrong'&&stats().wrong?`<span class="bubble">${stats().wrong}</span>`:''}</button>`;
function save(){
 try{store.set(KEY,JSON.stringify(state));storageError=false;}
 catch(err){storageError=true;toast('未能保存进度，请立即到“我的”导出备份。');}
}
function savedRecord(id){if(!state.records[id])state.records[id]={...E.record(state,id),goodDays:[]};return state.records[id];}
try{
 const raw=store.get(KEY);
 if(raw){try{const parsed=JSON.parse(raw);state=E.validateBackup({app:'知序',version:1,bankSha256:BANK.sourceSha256,state:parsed},BANK);
   if(parsed.active&&Array.isArray(parsed.active.ids)&&parsed.active.ids.every(id=>Q.has(id))&&Number.isInteger(parsed.active.index)&&parsed.active.index>=0&&parsed.active.index<parsed.active.ids.length&&typeof parsed.active.results==='object')state.active=parsed.active;
 }catch(err){brokenBackup=raw;}}
}catch(err){storageError=true;}
function toast(message){const t=document.getElementById('toast');t.textContent=message;t.classList.add('toast-show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('toast-show'),3200);}
function applyTheme(){
 const t={sage:['#32664f','#244e3d','#eaf0e5'],blue:['#3e657c','#294e64','#e9eff2'],rose:['#8a5d62','#70464e','#f2e8e9']}[state.settings.theme]||['#32664f','#244e3d','#eaf0e5'];
  ['--accent','--accent-deep','--tint'].forEach((k,i)=>document.documentElement.style.setProperty(k,t[i]));
 document.documentElement.style.setProperty('--qsize',state.settings.font==='large'?'24px':matchMedia('(max-width:600px)').matches?'19px':'21px');
}
function navigate(to,id=''){if(state.active && route==='quiz'){save();} location.hash='#/'+to+(id?'/'+encodeURIComponent(id):'');}
function parseRoute(){const parts=location.hash.replace(/^#\/?/,'').split('/');route=parts[0]||'home';routeId=decodeURIComponent(parts[1]||'');if(!['home','bank','wrong','knowledge','plan','settings','quiz','summary','favorites','essay'].includes(route))route='home';}
function shell(content){
 const s=stats(),navs=[['home','今日复习','home'],['bank','全部题库','grid'],['wrong','错题本','wrong'],['knowledge','知识手册','leaf'],['plan','15 天计划','calendar']];
 const d=new Date(),dateLabel=`${d.getMonth()+1} 月 ${d.getDate()} 日 · ${['周日','周一','周二','周三','周四','周五','周六'][d.getDay()]}`;
 return `<div class="shell"><aside class="sidebar"><button class="brand" data-nav="home"><span class="brand-mark">${ic('book')}</span><div><div class="brand-name">知序</div><div class="brand-caption">STUDY AT YOUR PACE</div></div></button><div class="side-label">我的复习手册</div><nav class="side-nav">${navs.map(a=>nav(...a)).join('')}</nav><div class="sidebar-bottom"><div class="pace-note">${ic('leaf')}<b>每天一点，慢慢记牢。</b>无需计时，也不用赶进度。<br>理解，比答得快更重要。</div><button class="profile-mini" data-nav="settings"><span class="avatar">${esc(state.settings.name.slice(0,1))}</span><div>${esc(state.settings.name)}的复习空间<small>人工智能基础 · 期末备考</small></div>${ic('settings')}</button></div></aside><main class="workspace">${storageError?'<div class="storage-warning">当前进度未能持久保存，请到“我的”导出备份。</div>':''}<header class="topbar ${route==='quiz'?'quiz-topbar':''}"><button class="mobile-brand" data-nav="home"><span class="brand-mark">${ic('book')}</span>知序</button><div class="crumb">人工智能基础 <span>/</span><strong>${({home:'今日复习',bank:'全部题库',wrong:'错题本',knowledge:'知识手册',plan:'复习计划',settings:'我的复习空间',quiz:'专注练习',summary:'本轮小结',favorites:'我的收藏',essay:'简答专练'})[route]}</strong></div><div class="top-actions"><span class="quiet-badge"><i class="dot"></i>你的专属题库</span><span class="date-tag">${dateLabel}</span><button class="icon-btn" aria-label="打开个人设置" data-nav="settings">${ic('settings')}</button></div></header>${content}<div class="footer">知序 · 按自己的节奏，把知识学扎实</div></main><nav class="bottom-nav" aria-label="主导航">${[['home','今日','home'],['bank','题库','grid'],['wrong','错题','wrong'],['knowledge','知识','leaf'],['plan','计划','calendar']].map(([to,label,icon])=>`<button data-nav="${to}" class="${route===to?'active':''}">${ic(icon)}<span>${label}</span>${to==='wrong'&&s.wrong?'<i class="nav-dot"></i>':''}</button>`).join('')}</nav></div>`;
}
function title(eyebrow,heading,description,right=''){return `<section class="intro"><div><div class="eyebrow">${eyebrow}</div><h1>${heading}</h1><p>${description}</p></div>${right}</section>`;}
function paperCard(p){const qs=BANK.questions.filter(q=>q.paper===p),n=qs.filter(q=>rec(q.id).attempts).length,m=qs.filter(q=>rec(q.id).level>=3&&!rec(q.id).wrongActive).length,essay=qs.find(q=>q.type==='essay');return `<button class="paper-card" data-action="paper" data-id="${p}"><div class="paper-top"><span class="paper-num">PAPER ${String(p).padStart(2,'0')}</span>${ic(n===51?'check':'arrow')}</div><h3>第 ${p} 套 · 综合练习</h3><p>30 单选 · 20 判断 · 简答「${esc(essay.theme)}」</p><div class="track"><span style="width:${n/51*100}%"></span></div><div class="paper-foot"><span>${n?`已练 ${n} / 51 题`:'还没开始，随时出发'}</span><span>${m?`掌握 ${m} 题`:'不限时'}</span></div></button>`;}
function home(){
 const s=stats(),daily=E.daily(state,BANK),current=Math.min(15,day()),completion=Math.round(s.attempted/510*100),active=state.active;
 const greeting=new Date().getHours()<11?'早上好':new Date().getHours()<18?'下午好':'晚上好';
 const nextPaper=Math.min(10,Math.max(1,day()));
 const suggestion=BANK.concepts.filter(c=>BANK.questions.some(q=>q.concept===c.id&&rec(q.id).wrongActive))[0]||C.get('cnn');
 return title('YOUR LITTLE STUDY ROUTINE',`${greeting}，${esc(state.settings.name)}。`,day()>15?'计划周期已结束，继续按薄弱知识点巩固。':'不着急，今天也把知识记牢一点。',`<button class="pill" data-nav="plan">${ic('calendar')}第 ${current} / 15 天</button>`)+
 `<div class="dash-grid"><section class="hero"><div class="hero-topline"><div class="eyebrow">TODAY’S FOCUS</div><span class="hero-badge">不限时 · 轻松学</span></div><h2>${active?'接着上次，慢慢来。':daily.ids.length?'给今天的自己，一点进步。':'今天的任务，已经完成。'}</h2><p>${active?`上次练到第 ${active.index+1} / ${active.ids.length} 题，进度已保存。`:daily.ids.length?'先复习到期错题，再认识新知识。答完一题，就理解一题。':'可以自由选一套试卷，或翻开知识手册再巩固。'}</p><div class="hero-bottom"><div class="hero-stats"><div><strong>${daily.newCount}</strong><small>待学新题</small></div><div><strong>${daily.due}</strong><small>待复习</small></div></div>${action(active?'resume':'daily',`${active?'继续练习':daily.ids.length?'开始今日复习':'自由练习'} ${ic('arrow')}`,'btn light')}</div><div class="hero-art"><svg viewBox="0 0 240 180"><ellipse cx="147" cy="85" rx="77" ry="48" transform="rotate(-38 147 85)"/><ellipse cx="147" cy="85" rx="77" ry="48" transform="rotate(20 147 85)"/><ellipse cx="147" cy="85" rx="77" ry="48" transform="rotate(78 147 85)"/><circle cx="147" cy="85" r="5"/><path d="M42 159h188M204 18l9 9m-9 0 9-9"/></svg></div></section><section class="progress-card"><div class="card-top"><h3>题库覆盖</h3><span>STEP BY STEP</span></div><div class="ring"><svg viewBox="0 0 150 150"><circle class="ring-base" cx="75" cy="75" r="65"/><circle class="ring-value" cx="75" cy="75" r="65" stroke-dasharray="${completion*4.084} 408.4"/></svg><div class="ring-text"><strong>${completion}<small>%</small></strong><p>已开启的知识</p></div></div><p class="progress-caption">已练 ${s.attempted} / 510 题 · 掌握 ${s.mastered} 题</p></section></div>
 <div class="stats-row">${[['今日练习',s.today.ids.length,'题','sun'],['客观题正确率',s.accuracy===null?'—':s.accuracy,s.accuracy===null?'':'%','chart'],['待巩固错题',s.wrong,'题','wrong'],['连续学习',s.streak,'天','leaf']].map(([l,v,u,i])=>`<div class="stat"><div class="stat-label">${l}${ic(i)}</div><div class="stat-value">${v}<small>${u}</small></div></div>`).join('')}</div>
 <div class="section-grid"><section><div class="section-head"><div><h2>从一套题，慢慢开始</h2><p>保留原卷顺序，随时暂停与继续</p></div><button class="text-btn" data-nav="bank">全部 10 套 ${ic('chevron')}</button></div><div class="paper-grid">${[nextPaper,nextPaper===10?1:nextPaper+1].map(paperCard).join('')}</div></section><section><div class="section-head"><h2>今天记住这一点</h2><button class="text-btn" data-nav="knowledge">知识手册 ${ic('chevron')}</button></div><div class="tip-card"><div class="eyebrow">A LITTLE REMINDER</div><h3>${esc(suggestion.title)}</h3><p>${esc(suggestion.memory)}</p><button class="text-btn" data-action="concept" data-id="${suggestion.id}">把知识串起来 ${ic('arrow')}</button><span class="tip-mark">✳</span></div></section></div><div class="note-line">${ic('shield')}进度保存在当前设备。换手机前，记得在“我的”导出备份。</div>`;
}
function questionRow(q,i){const r=rec(q.id),c=C.get(q.concept);return `<button class="question-row" data-action="open-question" data-id="${q.id}"><span class="row-no">${String(i+1).padStart(2,'0')}</span><div class="row-main"><div class="row-meta"><span>卷 ${q.paper} · ${typeName(q.type)} ${q.number}</span><span>${esc(c.title)}</span>${r.wrongActive?'<span class="tag red">待巩固</span>':r.level>=3?'<span class="tag">已掌握</span>':r.attempts?'<span class="tag warm">巩固中</span>':''}</div><p>${esc(q.stem)}</p></div>${ic('chevron')}</button>`;}
const matches=q=>!search||`${q.stem} ${q.options.map(o=>o.text).join(' ')} ${C.get(q.concept).title}`.toLowerCase().includes(search.toLowerCase());
function searchBar(placeholder){return `<label class="searchbox">${ic('search')}<input type="search" id="search" value="${esc(search)}" placeholder="${placeholder}" aria-label="${placeholder}"></label>`;}
function bankView(){
 if(routeId==='search'||search){const qs=BANK.questions.filter(matches).filter(q=>filter==='all'||q.type===filter);return title('QUESTION LIBRARY','找到想练的那道题。',`共 ${qs.length} 题，点击题目进入不限时练习。`)+`<div class="toolbar">${searchBar('搜索题干、选项或知识点')}<div class="chips">${[['all','全部'],['choice','单选'],['judge','判断'],['essay','简答']].map(([id,l])=>action('filter',l,`chip ${filter===id?'active':''}`,`data-id="${id}"`)).join('')}</div></div><div class="question-list">${qs.slice(0,limit).map(questionRow).join('')}</div>${qs.length>limit?action('more',`再看 ${Math.min(35,qs.length-limit)} 题`,'btn secondary full'):''}`;}
 return title('QUESTION LIBRARY','十套原题，一本就够。','510 道题 · 300 单选 · 200 判断 · 10 简答')+`<div class="toolbar">${searchBar('搜索题干、选项或知识点')}</div><div class="mode-grid">${[['random','shuffle','随机练习','打散顺序，检验真正理解'],['essays','edit','简答专练','10 个原题，8 类主题'],['favorites','star','我的收藏',`${stats().favorite} 道想再看一遍的题`]].map(([a,i,t,d])=>`<button class="mode-card" data-action="${a}"><span class="mode-icon">${ic(i)}</span><span><b>${t}</b><small>${d}</small></span></button>`).join('')}</div><div class="paper-grid all-papers">${Array.from({length:10},(_,i)=>paperCard(i+1)).join('')}</div><div class="notice">${esc(BANK.sourceNotice)}原文解析与新增的知识提示分别展示；容易产生歧义的题目另有“复习提醒”。</div>`;
}
function wrongView(){const qs=BANK.questions.filter(q=>rec(q.id).wrongActive).filter(matches).filter(q=>filter==='all'||q.type===filter);
 return title('MISTAKES ARE PART OF LEARNING','错过的，再理解一次。','答错自动收录；在两个不同日期答对，才移出待巩固。',action('wrong-session',`巩固错题 ${ic('arrow')}`,'btn small',!stats().wrong?'disabled':''))+`<div class="toolbar">${searchBar('搜索错题或知识点')}<div class="chips">${[['all','全部'],['choice','单选'],['judge','判断'],['essay','简答']].map(([id,l])=>action('filter',l,`chip ${filter===id?'active':''}`,`data-id="${id}"`)).join('')}</div></div>${qs.length?`<div class="question-list">${qs.slice(0,limit).map(questionRow).join('')}</div>${qs.length>limit?action('more','查看更多','btn secondary full'):''}`:`<div class="empty"><div class="empty-icon">${ic('leaf')}</div><h3>${stats().wrong?'这个筛选下没有错题':'错题本，留给进步的空间。'}</h3><p>${stats().wrong?'试试换个关键词或题型。':'答错的题会自动来到这里。看懂解析后，再隔天回来检验，记忆才更牢。'}</p>${action('daily','去练一组题','btn')}</div>`}`;
}
function knowledgeView(){
 if(routeId&&C.has(routeId)){const c=C.get(routeId),qs=BANK.questions.filter(q=>q.concept===c.id);return `<div class="knowledge-detail"><button class="back" data-nav="knowledge">${ic('back')}返回知识手册</button><div class="eyebrow" style="margin-top:20px">${esc(c.module)} · ${qs.length} 道关联原题</div><h1>${esc(c.title)}</h1><div class="panel"><div class="explain-block"><div class="explain-label">${ic('book')}核心理解</div><p>${esc(c.core)}</p></div><div class="explain-block"><div class="explain-label">${ic('info')}容易混淆</div><p>${esc(c.trap)}</p></div><div class="memory-box">${ic('leaf')} ${esc(c.memory)}</div><p class="small muted">根据题库考点整理的复习提示，请结合每题原文解析理解。</p>${action('concept-session',`练习这个知识点 ${ic('arrow')}`,'btn full',`data-id="${c.id}" style="margin-top:22px"`)}</div><div class="section-head"><h2>关联原题</h2><span class="small muted">${qs.length} 题</span></div><div class="question-list">${qs.map(questionRow).join('')}</div></div>`;}
 const modules=[...new Set(BANK.concepts.map(c=>c.module))];
 const cards=BANK.concepts.filter(c=>(filter==='all'||c.module===filter)&&(!search||`${c.title}${c.core}${c.trap}`.toLowerCase().includes(search.toLowerCase())));
 return title('CONNECT THE DOTS','把零散的题，连成知识。','34 张考点卡，从核心概念到易混点，再回到原题。')+`<div class="toolbar">${searchBar('搜索知识点，例如卷积、Python、GAN')}<div class="chips">${['all',...modules].map(m=>action('filter',m==='all'?'全部':esc(m),`chip ${filter===m?'active':''}`,`data-id="${esc(m)}"`)).join('')}</div></div><div class="concept-grid">${cards.map(c=>{const qs=BANK.questions.filter(q=>q.concept===c.id),m=qs.filter(q=>rec(q.id).level>=3&&!rec(q.id).wrongActive).length;return `<button class="concept-card" data-action="concept" data-id="${c.id}"><div class="eyebrow">${esc(c.module)}</div><h3>${esc(c.title)}</h3><p>${esc(c.core)}</p><div class="track"><span style="width:${m/qs.length*100}%"></span></div><div class="concept-foot"><span>${qs.length} 道关联原题</span><span>掌握 ${m} 题</span></div></button>`;}).join('')}</div>`;
}
function planView(){
 const s=stats(),d=day(),phase=d<=10?'第一阶段 · 认识所有原题':d<=13?'第二阶段 · 把错题学透':d<=15?'第三阶段 · 综合检验':'继续巩固 · 补齐薄弱点';
 return title('15 DAYS, ONE STEP AT A TIME','半个月，有计划地学。',`从 ${state.settings.startDate.replaceAll('-','.')} 到 ${E.addDays(state.settings.startDate,14).replaceAll('-','.')}，进度跟着你走。`,action('settings',`${ic('settings')}调整`,'pill'))+`<div class="plan-summary"><div class="plan-banner"><div class="eyebrow">${phase}</div><h2>覆盖全部，再反复检验。</h2><p>前 10 天每天一套新题，可分多组完成；后 5 天集中错题、薄弱考点与简答。漏学的题会保留，随时补上。</p><div class="calendar-strip">${Array.from({length:15},(_,i)=>{const k=E.addDays(state.settings.startDate,i);return `<span class="calendar-cell ${state.activity[k]?.answers?'done':''} ${i+1===d?'today':''}" title="${k}">${i+1}</span>`;}).join('')}</div></div><div class="panel"><div class="card-top"><h3>掌握，来自隔天也会。</h3>${ic('leaf')}</div><p class="small muted" style="margin:13px 0">正确后按 1、3、7 天安排回顾；答错立即回练。只有在 3 个不同日期答对且当前没有待巩固错误，才计入已掌握。</p><div class="info-row"><span>题库覆盖</span><b>${s.attempted} / 510</b></div><div class="info-row"><span>已掌握原题</span><b>${s.mastered} / 510</b></div><div class="info-row"><span>当前待巩固</span><b>${s.wrong} 题</b></div></div></div><div class="section-head"><h2>你的 15 天路线</h2><span class="small muted">答题不限时</span></div><div class="plan-days">${Array.from({length:15},(_,i)=>{const n=i+1,date=E.addDays(state.settings.startDate,i),seen=n<=10?BANK.questions.filter(q=>q.paper===n&&rec(q.id).attempts).length:0;return `<button class="day-card ${d===n?'today':''}" data-action="plan-day" data-id="${n}"><div class="day-index">${String(n).padStart(2,'0')}</div><h3>${n<=10?`第 ${n} 套 · 全卷覆盖`:n===11?'错题集中巩固':n===12?'薄弱知识专题':n===13?'简答表达练习':n===14?'综合抽题检验':'总复盘与查漏'}</h3><p>${date.slice(5).replace('-','月')}日</p><span class="tag ${n<=10&&seen===51?'':d===n?'':'warm'}">${n<=10?seen===51?'已覆盖 51 题':`已练 ${seen} / 51`:state.activity[date]?.answers?'已学习':'复盘与巩固'}</span></button>`;}).join('')}</div><div class="notice">计划帮助你安排节奏，“完全掌握”取决于实际理解和复测表现。最后几天仍有错题就继续巩固；简答题的掌握记录来自你的自评，不代表教师评分。</div>`;
}
function settingsView(){const s=stats();return title('MAKE IT YOURS','你的复习，按你的习惯。','换一种颜色，调整每组题量。进度也值得好好保存。')+`<div class="settings-grid"><section class="panel settings-panel"><h2>个人与学习偏好</h2><div class="field"><label for="name">怎么称呼你</label><input id="name" data-setting="name" maxlength="20" value="${esc(state.settings.name)}" autocomplete="nickname"></div><div class="field"><label for="startDate">15 天计划开始日期</label><input id="startDate" type="date" data-setting="startDate" value="${state.settings.startDate}"><small>改日期会调整每日任务，不会清除已有答题记录。</small></div><div class="field"><label for="batch">每组题量</label><select id="batch" data-setting="batch">${[5,10,20].map(n=>`<option value="${n}" ${state.settings.batch===n?'selected':''}>${n} 题 / 组</option>`).join('')}</select><small>只是分组，没有时间限制。完成一组后可继续补齐当天任务。</small></div><div class="field"><label>喜欢的颜色</label><div class="theme-options">${[['sage','鼠尾草绿','#32664f'],['blue','雾蓝','#3e657c'],['rose','灰玫瑰','#8a5d62']].map(([id,l,c])=>`<button class="theme-swatch ${state.settings.theme===id?'active':''}" data-action="theme" data-id="${id}" style="--swatch:${c}" aria-label="${l}" title="${l}"></button>`).join('')}</div></div><div class="field"><label for="font">题目字号</label><select id="font" data-setting="font"><option value="normal" ${state.settings.font==='normal'?'selected':''}>标准字号</option><option value="large" ${state.settings.font==='large'?'selected':''}>大字阅读</option></select></div><label class="checkline"><input type="checkbox" data-setting="shuffle" ${state.settings.shuffle?'checked':''}>随机练习时，打乱单选题选项顺序</label><p class="settings-note">整卷练习保留原题与选项顺序；复习时可避免只记住答案字母。</p></section><div><section class="panel settings-panel"><h2>进度与备份</h2><div class="info-row"><span>累计学习</span><b>${s.days} 天 / ${s.totalAttempts} 次作答</b></div><div class="info-row"><span>本地进度</span><b>${storageError?'保存失败，请备份':'已保存于当前浏览器'}</b></div><div class="setting-actions" style="margin-top:20px">${action('export',`${ic('download')}导出学习进度`,'btn secondary')}${action('import',`${ic('upload')}导入已有备份`,'btn secondary')}${action('download-app',`${ic('book')}下载离线单文件版`,'btn secondary')}${action('install',`${ic('home')}添加到手机桌面`,'btn secondary')}</div><p class="settings-note">同一手机请一直使用相同的浏览器和网址。切换设备、清理浏览器数据或使用无痕模式可能丢失进度，建议每天导出备份。多设备通过备份手动迁移。</p></section><section class="panel settings-panel" style="margin-top:20px"><h2>关于这本手册</h2><p class="small muted">510 道原题和原文解析均来自你提供的十卷合集。34 张知识卡为辅助复习整理。个别原题存在简化、歧义或时效性，在题目中单独提醒。</p><div class="info-row"><span>版本</span><b>知序 1.0 · 专属题库</b></div><div class="info-row"><span>练习方式</span><b>不限时 · 本地保存</b></div>${action('reset','清空本机学习记录','text-btn',`style="color:var(--red);margin-top:18px"`)}</section></div></div>`;}
function favoritesView(){const qs=BANK.questions.filter(q=>rec(q.id).favorite);return title('KEEP THE GOOD QUESTIONS','想再看一遍的，都在这里。',`${qs.length} 道收藏，不影响错题与掌握状态。`,action('favorite-session','练习收藏','btn small',!qs.length?'disabled':''))+(qs.length?`<div class="question-list">${qs.map(questionRow).join('')}</div>`:`<div class="empty"><div class="empty-icon">${ic('star')}</div><h3>给好题，留一个位置。</h3><p>练习时点一下右上角的星星，就能在这里找到它。</p>${action('daily','开始练习','btn')}</div>`);}
function essayView(){return title('WRITE IT IN YOUR OWN WORDS','把会的知识，表达清楚。','10 道简答原题 · 8 类主题 · 草稿自动保存 · 对照提纲自评')+`<div class="question-list">${BANK.questions.filter(q=>q.type==='essay').map(questionRow).join('')}</div>`;}
function correctAnswer(q){return rec(q.id).personalAnswer||q.answer;}
function answerText(q,key){const o=q.options.find(o=>o.key===key);return o?`${q.type==='choice'?key+' · ':''}${o.text}`:key;}
function quizView(){
 const a=state.active;if(!a){return `<div class="empty"><div class="empty-icon">${ic('book')}</div><h3>先选一组，随时开始。</h3><p>没有倒计时，读懂比速度重要。</p>${action('daily','开始今日复习','btn')}</div>`;}
 const q=Q.get(a.ids[a.index]);if(!q){state.active=null;save();return quizView();}
 const r=rec(q.id),result=a.results[q.id],submitted=!!result,c=C.get(q.concept),answer=correctAnswer(q);
 const order=a.order?.[q.id]||q.options.map(o=>o.key),options=order.map(k=>q.options.find(o=>o.key===k)).filter(Boolean);
 const selected=a.selected?.[q.id];
 return `<div class="quiz-layout"><div class="quiz-top">${action('pause',`${ic('back')}暂停，回到今日`,'back')}<div class="quiz-top-right"><span>${esc(a.title)}</span>${action('jump',`${a.index+1} / ${a.ids.length} ${ic('menu')}`,'text-btn')}</div></div><div class="quiz-progress"><span style="width:${(a.index+1)/a.ids.length*100}%"></span></div><div class="quiz-label"><div class="quiz-meta"><span class="tag">${typeName(q.type)}</span><span>卷 ${q.paper} · 第 ${q.number} 题</span></div>${action('favorite',ic('star'),`icon-btn ${r.favorite?'on':''}`,`data-id="${q.id}" aria-label="${r.favorite?'取消收藏':'收藏本题'}"`)}</div><article class="question-card"><div class="eyebrow">${esc(c.module)} / ${esc(c.title)}</div><h1>${esc(q.stem)}</h1>${q.type==='essay'?`<textarea id="essay-draft" class="essay-input" placeholder="用自己的话写一写。可以先列提纲，再写成完整短文…" aria-label="简答题草稿">${esc(r.draft)}</textarea><div class="essay-foot"><span id="draft-count">${(r.draft||'').replace(/\s/g,'').length} 字 · 建议 500–800 字</span><span>草稿自动保存</span></div>`:`<div class="options">${options.map(o=>{const chosen=selected===o.key,correct=submitted&&o.key===answer,wrong=submitted&&chosen&&o.key!==answer;return `<button class="option ${correct?'correct':wrong?'wrong':chosen?'chosen':''}" data-action="select" data-id="${o.key}" aria-pressed="${chosen}" ${submitted?'disabled':''}><span class="option-key">${q.type==='choice'?o.key:ic(o.key==='正确'?'check':'cross')}</span><span class="option-text">${esc(o.text)}</span>${correct?ic('check'):wrong?ic('cross'):''}</button>`;}).join('')}</div>`}
 <div class="quiz-actions"><span class="no-clock">${ic('leaf')}没有倒计时，想清楚再答</span>${submitted?action('next',`${a.ids.every(id=>a.results[id])?'完成本组':'下一题'} ${ic('arrow')}`,'btn'):q.type==='essay'?action('essay-reference',`${a.essayShown?.[q.id]?'对照要点，自评':'写好后，看参考要点'} ${ic('arrow')}`,'btn'):action('submit',`提交答案 ${ic('arrow')}`,'btn',selected?'':'disabled')}</div></article>
 ${(submitted||q.type==='essay'&&a.essayShown?.[q.id])?explanation(q,result):''}<div class="note-line">${ic('info')}原题答案与解析为参考性质。可对照课程材料，在解析下方添加个人订正。</div></div>`;
}
function explanation(q,result){const c=C.get(q.concept),r=rec(q.id),answer=correctAnswer(q),a=state.active;return `<section class="answer-panel" id="answer-panel">${q.type==='essay'?`<div class="answer-result"><div><strong>${ic('edit')}对照提纲，用自己的话复述</strong><small>以下是原文写作要点，不是唯一标准答案。</small></div></div>`:`<div class="answer-result"><div><strong class="${result.correct?'':'fail'}">${ic(result.correct?'check':'wrong')}${result.correct?'答对了，理解再加一分。':'这道题，值得再理解一次。'}</strong><small>${result.correct?'已安排间隔复习，隔天再检验。':'已收进错题本，完成后可立即回练。'}</small></div><div class="answer-keys">${r.personalAnswer?'个人订正答案':'参考答案'}<b>${esc(answer)}</b></div></div>`}
 <div class="explain-block"><div class="explain-label">${ic('book')}${q.type==='essay'?'原文参考写作要点':'原文解析'}</div><p>${esc(q.explanation)}</p></div>
 ${q.note?`<div class="notice"><b>复习提醒</b><br>${esc(q.note)}</div>`:''}${r.personalAnswer?`<div class="notice">本题已按你的个人订正判题：${esc(answerText(q,r.personalAnswer))}。原文参考答案仍为 ${esc(q.answer)}；上方解析保留原文，请结合你的笔记辨别。</div>`:''}
 <div class="explain-block"><div class="explain-label">${ic('leaf')}知识点 · ${esc(c.title)}</div><p>${esc(c.core)}</p></div><div class="explain-block"><div class="explain-label">${ic('info')}别混淆</div><p>${esc(c.trap)}</p></div><div class="memory-box">${esc(c.memory)}</div>
 ${q.type==='essay'&&!result?`<div class="divider"></div><div class="explain-label">${ic('edit')}逐项自评 · 每项 0–5 分</div><p class="small muted">由你对照提纲判断，不是 AI 评分或教师评分。未能独立复述时，请选“还需巩固”。</p><div class="rubric-grid">${['主题明确','内容与例子','逻辑与结构','语言与表达'].map((l,i)=>`<div class="rubric-item"><label for="rubric-${i}">${l}</label><select id="rubric-${i}" class="rubric"><option value="">请选择</option>${[0,1,2,3,4,5].map(n=>`<option value="${n}">${n} 分</option>`).join('')}</select></div>`).join('')}</div><p id="rubric-score" class="rubric-score">完成四项自评后，记录本次结果。</p><div class="chips">${action('essay-grade',`${ic('refresh')}还需巩固`,'btn secondary',`data-id="no"`)}${action('essay-grade',`${ic('check')}已能独立复述`,'btn',`data-id="yes" disabled id="essay-understood"`)}</div>`:''}
 <div class="learn-notes"><span class="small muted">${q.siblings.length?`同题还出现在 ${q.siblings.map(id=>'卷 '+Q.get(id).paper).filter((v,i,a)=>a.indexOf(v)===i).join('、')}`:'每次回顾，都让理解更深一点。'}</span>${action('toggle-note',`${ic('edit')}我的笔记与订正`,'text-btn')}</div><div id="note-editor" class="${noteOpen?'':'hidden'}"><textarea class="note-area" id="personal-note" aria-label="个人笔记" placeholder="记下为什么选错、老师的补充或自己的例子…">${esc(r.note)}</textarea>${q.type!=='essay'?`<label class="small muted" for="personal-answer">按老师课件订正答案</label><select class="note-area" style="min-height:42px;margin-top:7px" id="personal-answer"><option value="">使用原文参考答案 ${esc(q.answer)}</option>${q.options.map(o=>`<option value="${esc(o.key)}" ${r.personalAnswer===o.key?'selected':''}>${esc(answerText(q,o.key))}</option>`).join('')}</select><p class="settings-note">订正后，仅未来作答使用新答案，保留历史记录及原文解析。建议同时写清订正依据。</p>`:''}</div>${result?`<div class="quiz-actions"><span class="small muted">${result.correct?'下次回顾：'+esc(r.due||today()):'本组完成后，优先再练'}</span>${action('next',`${a.ids.every(id=>a.results[id])?'完成本组':'继续下一题'} ${ic('arrow')}`,'btn')}</div>`:''}</section>`;}
function summaryView(){const x=lastSummary||state.sessions.at(-1);if(!x)return `<div class="empty"><h3>还没有本轮小结</h3>${action('daily','开始练习','btn')}</div>`;const wrong=x.wrongIds||[],correct=x.correct||0,total=x.total||0,objective=x.objectiveTotal||0;return `<div class="quiz-layout"><div class="summary-head">${ic(wrong.length?'leaf':'trophy')}<div class="eyebrow">A LITTLE PROGRESS, EVERY DAY</div><h1>又认真学完一组，真好。</h1><p>${wrong.length?`${wrong.length} 道题需要再巩固，读懂后再练一次。`:'今天记住的，过几天再回来检验。'}</p></div><div class="panel"><div class="summary-metrics"><div><strong>${total}</strong><span>本组作答 / 题</span></div><div><strong>${objective?Math.round((x.objectiveCorrect||0)/objective*100)+'%':'—'}</strong><span>客观题正确率</span></div><div><strong>${wrong.length}</strong><span>还需巩固 / 题</span></div></div>${x.essayCount?`<p class="small muted" style="text-align:center">含 ${x.essayCount} 道简答自评，未计入客观题正确率。</p>`:''}<div class="summary-actions">${wrong.length?action('retry-summary',`再理解一遍 ${ic('refresh')}`,'btn'):action('daily',`继续今日任务 ${ic('arrow')}`,'btn')}${action('home','回到今日','btn secondary')}</div><p class="small muted" style="text-align:center">本轮结果已保存。错题须在两个不同日期答对，才移出待巩固。</p></div>${wrong.length?`<div class="section-head"><h2>本组需要巩固</h2><span class="small muted">不必着急</span></div><div class="question-list">${wrong.map(id=>Q.get(id)).filter(Boolean).map(questionRow).join('')}</div>`:''}</div>`;}
function render(scroll=false){applyTheme();const views={home,bank:bankView,wrong:wrongView,knowledge:knowledgeView,plan:planView,settings:settingsView,quiz:quizView,summary:summaryView,favorites:favoritesView,essay:essayView};root.innerHTML=shell((views[route]||home)());if(isNative)nativeLabels();if(scroll)window.scrollTo({top:0,behavior:'instant'});}
function nativeLabels(){
 const install=document.querySelector('[data-action="install"]');if(install)install.innerHTML=ic('info')+'独立离线版说明';
 const portable=document.querySelector('[data-action="download-app"]');if(portable)portable.classList.add('hidden');
 for(const el of document.querySelectorAll('.settings-note'))if(el.textContent.includes('同一手机请一直使用'))el.textContent='题库已经安装在手机里，无需连接电脑或网络。进度保存在应用内；卸载、清除应用数据或换手机前，请导出学习进度备份。';
 for(const el of document.querySelectorAll('.info-row b'))if(el.textContent==='已保存于当前浏览器')el.textContent='已保存于手机应用内';
 for(const el of document.querySelectorAll('.info-row b'))if(el.textContent==='知序 1.0 · 专属题库')el.textContent='知序 1.1 · 独立离线版';
}
function modal(title,html,actions=''){overlay.innerHTML=`<div class="dialog-backdrop"><section class="dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dialog-head"><h2>${title}</h2>${action('close',ic('cross'),'icon-btn','aria-label="关闭窗口"')}</div>${html}${actions?`<div class="dialog-actions">${actions}</div>`:''}</section></div>`;overlay.querySelector('button')?.focus();}
function closeModal(){overlay.innerHTML='';}
function begin(ids,title,opts={}){
 ids=[...new Set(ids)].filter(id=>Q.has(id));if(!ids.length){toast('当前没有需要练习的题目，可以去题库自由选题。');return;}
 if(state.active&&!opts.replace){modal('上次的练习还在。',`<p>「${esc(state.active.title)}」练到第 ${state.active.index+1} / ${state.active.ids.length} 题。你可以继续，也可以开启这组练习。已提交的答题结果会保留。</p>`,action('resume','继续上次','btn secondary')+action('replace-session','开始新练习','btn'));window.__pendingSession={ids,title,opts};return;}
 if(opts.random)ids=E.shuffle(ids);if(opts.batch)ids=ids.slice(0,state.settings.batch);
 const order={};for(const id of ids){const q=Q.get(id);order[id]=(opts.random&&state.settings.shuffle&&q.type==='choice'?E.shuffle(q.options):q.options).map(o=>o.key);}
 state.active={ids,title,index:0,selected:{},results:{},order,essayShown:{},started:today()};noteOpen=false;save();closeModal();navigate('quiz');if(route==='quiz')render(true);
}
function dailyStart(){const d=E.daily(state,BANK);if(!d.ids.length){navigate('bank');toast('今日任务已完成，可以自由练习。');return;}begin(d.ids,'今日复习',{batch:true});}
function finish(){const a=state.active,entries=Object.entries(a.results),qs=entries.map(([id,r])=>({q:Q.get(id),r})),objective=qs.filter(x=>x.q.type!=='essay');
 lastSummary={date:today(),title:a.title,total:entries.length,correct:entries.filter(([,r])=>r.correct).length,wrongIds:entries.filter(([,r])=>!r.correct).map(([id])=>id),objectiveTotal:objective.length,objectiveCorrect:objective.filter(x=>x.r.correct).length,essayCount:qs.length-objective.length};
 state.sessions.push(lastSummary);state.sessions=state.sessions.slice(-100);state.active=null;save();navigate('summary');}
function submitResult(correct,selected){const a=state.active,q=Q.get(a.ids[a.index]);if(a.results[q.id])return;E.grade(state,q.id,correct,selected);a.results[q.id]={correct,selected};save();render();if(!correct)document.getElementById('answer-panel')?.scrollIntoView({behavior:'smooth',block:'start'});}
function exportData(){
 const text=JSON.stringify({app:'知序',version:1,bankSha256:BANK.sourceSha256,exportedAt:new Date().toISOString(),state},null,2);
 const name=`知序学习进度-${today()}.json`;
 if(isNative&&typeof Native.exportBackup==='function'){Native.exportBackup(text,name);return;}
 download(new Blob([text],{type:'application/json'}),name);toast('学习进度已导出，请妥善保存。');
}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);}
function installHelp(){
 if(isNative){modal('知序 · 独立离线版','<p>510 道原题、解析与知识手册已随应用安装。随时打开即可练习，不需要电脑或网络。进度保存在此应用内，卸载前请先导出备份。</p>');return;}
 if(standalonePrompt){standalonePrompt.prompt();standalonePrompt=null;return;}
 const isSecure=window.isSecureContext,ios=/iPhone|iPad|iPod/.test(navigator.userAgent);modal('把知序放到手机桌面',`<p>${ios?'在 Safari 中点底部“分享”，选择“添加到主屏幕”，名称保留“知序”。':'用手机浏览器打开后，点右上角菜单，选择“安装应用”或“添加到主屏幕”。'}</p><div class="notice">${isSecure?'此网址支持离线缓存。首次完整打开后，在当前设备上可离线复习。':'当前使用局域网 HTTP 地址：手机需要与电脑连接同一网络，且电脑服务保持开启。独立安装及手机离线缓存需要 HTTPS 网址；可将交付文件夹发布为静态站点。'}</div><p>桌面单文件版可直接离线打开；手机本地文件能否运行取决于浏览器。学习进度只存当前浏览器，记得导出备份。</p>`);
}
document.addEventListener('click',async event=>{
 const btn=event.target.closest('[data-action],[data-nav]');if(!btn)return;
 if(btn.dataset.nav){closeModal();search='';filter='all';limit=35;navigate(btn.dataset.nav);return;}
 const id=btn.dataset.id,a=state.active,name=btn.dataset.action;
 switch(name){
 case 'home':navigate('home');break;
 case 'settings':navigate('settings');break;
 case 'close':closeModal();break;
 case 'daily':closeModal();dailyStart();break;
 case 'resume':closeModal();navigate('quiz');if(route==='quiz')render(true);break;
 case 'replace-session':{const p=window.__pendingSession;if(p){state.active=null;begin(p.ids,p.title,{...p.opts,replace:true});delete window.__pendingSession;}break;}
 case 'paper':modal(`第 ${id} 套 · 综合练习`,`<p>30 道单选、20 道判断、1 道简答。保留原卷顺序，答题不限时，提交后立即查看解析。可以随时暂停。</p>`,action('paper-unseen','只练未做题','btn secondary',`data-id="${id}"`)+action('paper-start','练习整套','btn',`data-id="${id}"`));break;
 case 'paper-start':begin(BANK.questions.filter(q=>q.paper===Number(id)).map(q=>q.id),`第 ${id} 套原题`);break;
 case 'paper-unseen':begin(BANK.questions.filter(q=>q.paper===Number(id)&&!rec(q.id).attempts).map(q=>q.id),`第 ${id} 套 · 未做题`,{batch:true});break;
 case 'random':begin(BANK.questions.filter(q=>q.type!=='essay').map(q=>q.id),'随机练习',{random:true,batch:true});break;
 case 'essays':navigate('essay');break;
 case 'favorites':navigate('favorites');break;
 case 'wrong-session':begin(BANK.questions.filter(q=>rec(q.id).wrongActive).map(q=>q.id),'错题巩固',{random:true,batch:true});break;
 case 'favorite-session':begin(BANK.questions.filter(q=>rec(q.id).favorite).map(q=>q.id),'收藏练习',{random:true,batch:true});break;
 case 'filter':filter=id;limit=35;render();break;
 case 'more':limit+=35;render();break;
 case 'concept':search='';filter='all';navigate('knowledge',id);break;
 case 'concept-session':begin(BANK.questions.filter(q=>q.concept===id).map(q=>q.id),C.get(id).title,{random:true,batch:true});break;
 case 'open-question':begin([id],'单题练习');break;
 case 'select':if(a&&!a.results[a.ids[a.index]]){a.selected[a.ids[a.index]]=id;save();render();}break;
 case 'submit':if(a){const q=Q.get(a.ids[a.index]),answer=a.selected[q.id];if(answer)submitResult(answer===correctAnswer(q),answer);}break;
 case 'next':if(a&&a.results[a.ids[a.index]]){if(a.ids.every(id=>a.results[id]))finish();else{const next=a.ids.findIndex((id,i)=>i>a.index&&!a.results[id]);a.index=next>=0?next:a.ids.findIndex(id=>!a.results[id]);noteOpen=false;save();render(true);}}break;
 case 'pause':save();navigate('home');toast('已保存进度，下次可以接着练。');break;
 case 'favorite':{const r=savedRecord(id);r.favorite=!r.favorite;save();render();toast(r.favorite?'已放入收藏':'已取消收藏');break;}
 case 'toggle-note':noteOpen=!noteOpen;document.getElementById('note-editor')?.classList.toggle('hidden',!noteOpen);break;
 case 'essay-reference':if(a){a.essayShown[a.ids[a.index]]=true;save();render();document.getElementById('answer-panel')?.scrollIntoView({behavior:'smooth',block:'start'});}break;
 case 'essay-grade':{if(!a)break;const qs=[...document.querySelectorAll('.rubric')];if(id==='yes'&&qs.some(s=>s.value==='')){toast('先完成四项自评，再记录理解情况。');break;}const total=qs.reduce((n,s)=>n+Number(s.value||0),0);submitResult(id==='yes',`自评 ${total}/20 · ${id==='yes'?'已能独立复述':'还需巩固'}`);break;}
 case 'jump':if(a)modal('本组题目',`<p>绿色表示已作答。可回看已完成的题，提交结果不会被重复记录。</p><div class="jump-grid">${a.ids.map((q,i)=>action('jump-to',i+1,`jump-cell ${a.results[q]?'done':''} ${a.index===i?'current':''}`,`data-id="${i}"`)).join('')}</div>`);break;
 case 'jump-to':if(a){a.index=Number(id);noteOpen=false;save();closeModal();render(true);}break;
 case 'retry-summary':{const x=lastSummary||state.sessions.at(-1);if(x)begin(x.wrongIds,'本组错题再练',{random:true});break;}
 case 'plan-day':{const n=Number(id);if(n<=10){begin(BANK.questions.filter(q=>q.paper===n).map(q=>q.id),`第 ${n} 天 · 第 ${n} 套`);}else if(n===11){begin(BANK.questions.filter(q=>rec(q.id).wrongActive).map(q=>q.id),'错题集中巩固',{random:true,batch:true});}else if(n===12){const list=BANK.questions.filter(q=>rec(q.id).level<3);begin(list.map(q=>q.id),'薄弱考点练习',{random:true,batch:true});}else if(n===13){navigate('essay');}else if(n===14){begin(BANK.questions.filter(q=>q.type!=='essay').map(q=>q.id),'综合抽题检验',{random:true,batch:true});}else{const list=BANK.questions.filter(q=>!rec(q.id).attempts||rec(q.id).wrongActive||E.isDue(rec(q.id)));if(list.length)begin(list.map(q=>q.id),'总复盘与查漏',{batch:true});else navigate('knowledge');}break;}
 case 'theme':state.settings.theme=id;save();render();break;
 case 'export':exportData();break;
 case 'import':if(isNative&&typeof Native.importBackup==='function')Native.importBackup();else document.getElementById('backup-input').click();break;
 case 'confirm-import':if(window.__importState){state=window.__importState;delete window.__importState;save();closeModal();navigate('home');render(true);toast('已恢复备份进度。');}break;
 case 'reset':modal('清空本机学习记录？','<p>这会清除答题、错题、收藏、笔记与草稿。建议先导出备份，清空后可通过备份恢复。</p>',action('export','先导出备份','btn secondary')+action('confirm-reset','确认清空','btn danger'));break;
 case 'confirm-reset':{const settings={...state.settings};state=E.fresh();state.settings=settings;save();closeModal();navigate('home');render(true);toast('本机学习记录已清空。');break;}
 case 'install':installHelp();break;
 case 'download-app':if(isNative){installHelp();break;}try{const html=await(await fetch(location.protocol==='file:'?location.href:'./离线刷题.html')).text();download(new Blob([html],{type:'text/html;charset=utf-8'}),'知序-离线刷题.html');}catch(err){toast('下载失败，请从交付文件夹复制“离线刷题.html”。');}break;
 case 'welcome-start':closeModal();break;
 }
});
document.addEventListener('input',event=>{
 const el=event.target;
 if(el.id==='search'){const pos=el.selectionStart;search=el.value;limit=35;if(route==='bank')routeId='search';render();const input=document.getElementById('search');input?.focus();try{input?.setSelectionRange(pos,pos);}catch(err){} }
 if(el.id==='essay-draft'&&state.active){const id=state.active.ids[state.active.index];savedRecord(id).draft=el.value;document.getElementById('draft-count').textContent=`${el.value.replace(/\s/g,'').length} 字 · 建议 500–800 字`;clearTimeout(saveTimer);saveTimer=setTimeout(save,350);}
 if(el.id==='personal-note'&&state.active){savedRecord(state.active.ids[state.active.index]).note=el.value;clearTimeout(saveTimer);saveTimer=setTimeout(save,350);}
});
document.addEventListener('change',event=>{
 const el=event.target,k=el.dataset.setting;
 if(k){if(k==='name')state.settings.name=el.value.trim().slice(0,20)||'同学';else if(k==='batch')state.settings.batch=Number(el.value);else if(k==='shuffle')state.settings.shuffle=el.checked;else if(k==='startDate'){if(!el.value||E.dayKey(new Date(el.value+'T12:00:00'))!==el.value){toast('请选择有效的计划日期。');return;}state.settings.startDate=el.value;}else state.settings[k]=el.value;save();applyTheme();toast('偏好已保存。');}
 if(el.classList.contains('rubric')){const vals=[...document.querySelectorAll('.rubric')].map(s=>s.value),done=vals.every(v=>v!=='');document.getElementById('rubric-score').textContent=done?`本次自评 ${vals.reduce((a,v)=>a+Number(v),0)} / 20 分；能否独立复述，由你确认。`:'完成四项自评后，记录本次结果。';document.getElementById('essay-understood').disabled=!done;}
 if(el.id==='personal-answer'&&state.active){const id=state.active.ids[state.active.index],r=savedRecord(id);r.personalAnswer=el.value||undefined;save();toast('订正已保存，下次作答生效。');}
});
function receiveBackup(text){
 try{if(text.length>12*1024*1024)throw Error('备份文件过大。');const value=JSON.parse(text),clean=E.validateBackup(value,BANK);window.__importState=clean;const s=E.stats(clean,BANK);modal('恢复这份学习进度？',`<p>备份包含 ${s.attempted} 道已练题、${s.wrong} 道待巩固错题。导入会替换本机现有记录，建议先导出当前备份。</p>`,action('export','先导出当前进度','btn secondary')+action('confirm-import','确认恢复','btn'));}catch(err){toast(err.message||'无法读取备份文件。');}
}
window.ZhixuApp={receiveBackup,notify:toast,save,back(){if(overlay.firstChild){closeModal();return true;}if(route!=='home'){save();navigate('home');return true;}return false;}};
document.getElementById('backup-input').addEventListener('change',async event=>{
 const file=event.target.files[0];event.target.value='';if(!file)return;if(file.size>12*1024*1024){toast('备份文件过大，请选择知序导出的 JSON 文件。');return;}
 try{receiveBackup(await file.text());}catch(err){toast('无法读取备份文件。');}
});
window.addEventListener('hashchange',()=>{const previous=route;parseRoute();if(previous!==route){search='';filter='all';limit=35;}noteOpen=false;render(true);});
window.addEventListener('beforeunload',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();standalonePrompt=event;});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeModal();if(event.key==='Tab'&&overlay.firstChild){const nodes=[...overlay.querySelectorAll('button,input,select,textarea,a[href]')].filter(n=>!n.disabled),first=nodes[0],last=nodes.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}});
if(!isNative&&'serviceWorker'in navigator&&location.protocol!=='file:'&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{});
parseRoute();render();
if(brokenBackup){modal('检测到一份无法读取的旧记录','<p>为了避免覆盖，旧记录暂未改动。请先下载原始记录备份，再开始练习；如果你已有知序备份，可在“我的”导入。</p>');download(new Blob([brokenBackup],{type:'application/json'}),'知序-待检查的原始记录.json');}
else if(!stats().totalAttempts&&!localStorageSafeGet('zhixu-welcomed')){
 modal('你好，欢迎来到知序。',`<p>这是为你的《人工智能基础》准备的复习空间。接下来的半个月，每天学一点，错过的再认真理解一次。</p><div class="welcome-points"><div><span class="mode-icon">${ic('book')}</span><span><b>十套原题，全数收好</b><small>510 题与原文解析，随时练习</small></span></div><div><span class="mode-icon">${ic('leaf')}</span><span><b>答题不限时，错题反复学</b><small>1、3、7 天间隔回顾，关注真正理解</small></span></div><div><span class="mode-icon">${ic('calendar')}</span><span><b>先覆盖，再巩固</b><small>10 天新题＋5 天复盘，每组可自由暂停</small></span></div></div><p class="small">题库答案为参考性质；简答使用对照提纲自评。记得在“我的”定期导出进度备份。</p>${action('welcome-start','翻开我的复习手册 '+ic('arrow'),'btn full')}`);
 try{store.set('zhixu-welcomed','1');}catch(err){}
}
function localStorageSafeGet(key){try{return store.get(key);}catch(err){return null;}}
})();

/* Separate records per course. Correcting twice on different days clears a wrong item. */
const ReviewEngine=(()=>{
  const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const add=(d,n)=>{const [y,m,x]=d.split('-').map(Number),v=new Date(y,m-1,x+n,12);return day(v)};
  const fresh=()=>({version:1,records:{},active:null,topicsRead:[],summary:null});
  const record=(s,id)=>s.records[id]||{attempts:0,correct:0,wrong:0,wrongActive:false,goodDays:[],level:0,favorite:false,draft:'',note:'',due:null};
  function grade(s,id,correct,answer,today=day(),self=false){
    const before=record(s,id),r={...before,goodDays:[...(before.goodDays||[])]};
    r.attempts++;r.lastDay=today;r.lastAnswer=answer;r.lastCorrect=correct;r.self=self;
    if(correct){r.correct++;if(!r.goodDays.includes(today))r.goodDays.push(today);r.level=Math.min(3,r.goodDays.length);if(r.wrongActive&&r.goodDays.length>=2)r.wrongActive=false;r.due=add(today,r.level>=3?7:r.level===2?3:1)}
    else{r.wrong++;r.level=0;r.goodDays=[];r.wrongActive=true;r.due=today}
    s.records[id]=r;return r;
  }
  function stats(s,b,today=day()){
    const rs=b.questions.map(q=>record(s,q.id)),automatic=b.questions.filter(q=>q.gradeMode==='auto'),ar=automatic.map(q=>record(s,q.id)),attempts=ar.reduce((n,r)=>n+r.attempts,0);
    return{done:rs.filter(r=>r.attempts).length,mastered:rs.filter(r=>r.level>=3&&!r.wrongActive).length,wrong:rs.filter(r=>r.wrongActive).length,due:rs.filter(r=>r.attempts&&r.due&&r.due<=today).length,today:rs.filter(r=>r.lastDay===today).length,accuracy:attempts?Math.round(ar.reduce((n,r)=>n+r.correct,0)/attempts*100):null,favorite:rs.filter(r=>r.favorite).length};
  }
  function daily(s,b,n=10,today=day()){
    const main=b.questions.filter(q=>q.sourceGroup!=='exam'),due=main.filter(q=>{const r=record(s,q.id);return r.attempts&&r.due&&r.due<=today}).sort((a,b)=>Number(record(s,b.id).wrongActive)-Number(record(s,a.id).wrongActive)||(record(s,a.id).due||'').localeCompare(record(s,b.id).due||''));
    const unseen=main.filter(q=>!record(s,q.id).attempts),notDue=main.filter(q=>record(s,q.id).attempts&&!due.some(x=>x.id===q.id));
    return[...due,...unseen,...notDue].slice(0,n).map(q=>q.id);
  }
  function clean(value,bank){
    if(!value||typeof value!=='object'||Array.isArray(value)||!value.records||typeof value.records!=='object'||Array.isArray(value.records))throw Error('学习记录格式不正确');
    const s=fresh(),Q=new Map(bank.questions.map(q=>[q.id,q])),validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d));
    for(const [id,r]of Object.entries(value.records)){
      if(!Q.has(id)||!r||typeof r!=='object')continue;
      for(const k of ['attempts','correct','wrong','level'])if(!Number.isInteger(r[k])||r[k]<0||r[k]>1000000)throw Error('学习记录数值无效');
      if(r.correct+r.wrong!==r.attempts||r.level>3)throw Error('学习记录计数不一致');
      s.records[id]={...record(s,id),attempts:r.attempts,correct:r.correct,wrong:r.wrong,level:r.level,goodDays:Array.isArray(r.goodDays)?[...new Set(r.goodDays.filter(validDate))].slice(-1000):[],wrongActive:!!r.wrongActive,favorite:!!r.favorite,draft:String(r.draft||'').slice(0,60000),note:String(r.note||'').slice(0,10000),due:validDate(r.due)?r.due:null,lastDay:validDate(r.lastDay)?r.lastDay:null,lastAnswer:String(r.lastAnswer||'').slice(0,60000),self:!!r.self,lastCorrect:!!r.lastCorrect};
    }
    const topics=new Set(bank.topics.map(t=>t.id));s.topicsRead=Array.isArray(value.topicsRead)?value.topicsRead.filter(x=>topics.has(x)):[];
    const a=value.active;
    if(a&&Array.isArray(a.ids)&&a.ids.length>0&&a.ids.length<=1000&&a.ids.every(id=>Q.has(id))&&Number.isInteger(a.index)&&a.index>=0&&a.index<a.ids.length){
      const ids=[...new Set(a.ids)],selected={},revealed={},results={};
      for(const id of ids){const q=Q.get(id);const pick=String(a.selected?.[id]||'');if(q.type==='multi'?/^[A-F]+$/.test(pick)&&[...pick].every(k=>q.options.some(o=>o.key===k)):q.options.some(o=>o.key===pick))selected[id]=pick;if(a.revealed?.[id]===true)revealed[id]=true;const r=a.results?.[id];if(r&&typeof r.correct==='boolean'&&typeof r.self==='boolean'&&Number.isInteger(r.attempt)&&r.attempt===s.records[id]?.attempts){results[id]={correct:r.correct,self:r.self,attempt:r.attempt};revealed[id]=true}}
      s.active={title:String(a.title||'练习').slice(0,100),ids,index:Math.min(a.index,ids.length-1),selected,revealed,results};
    }
    const summary=value.summary;
    if(summary&&Array.isArray(summary.wrongIds)&&Number.isInteger(summary.total)&&summary.total>0&&summary.total<=1000&&['autoTotal','autoCorrect','selfTotal'].every(k=>Number.isInteger(summary[k])&&summary[k]>=0)&&summary.autoCorrect<=summary.autoTotal&&summary.autoTotal+summary.selfTotal===summary.total){
      s.summary={title:String(summary.title||'练习').slice(0,100),total:summary.total,autoTotal:summary.autoTotal,autoCorrect:summary.autoCorrect,selfTotal:summary.selfTotal,wrongIds:[...new Set(summary.wrongIds.filter(id=>Q.has(id)))]};
    }
    return s;
  }
  return{day,add,fresh,record,grade,stats,daily,clean};
})();
if(typeof module!=='undefined')module.exports=ReviewEngine;

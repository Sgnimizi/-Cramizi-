/* 独立的学习状态与间隔复习规则。所有日期使用用户设备的本地日期。 */
const StudyEngine = (() => {
  const DAY = 86400000;
  const dayKey = (date = new Date()) => {
    const d = date instanceof Date ? date : new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };
  const ordinal = key => { const [y,m,d] = key.split('-').map(Number); return Math.floor(Date.UTC(y,m-1,d)/DAY); };
  const addDays = (key,n) => { const d = new Date((ordinal(key)+n)*DAY); return d.toISOString().slice(0,10); };
  const fresh = () => ({version:1,settings:{name:'同学',startDate:dayKey(),theme:'sage',font:'normal',batch:10,shuffle:true},records:{},sessions:[],activity:{},active:null});
  function planDay(state, today=dayKey()) { return Math.max(1,ordinal(today)-ordinal(state.settings.startDate)+1); }
  function record(state,id) { return state.records[id] || {attempts:0,correct:0,wrong:0,level:0,goodDays:[],wrongActive:false,favorite:false,note:'',draft:''}; }
  function isDue(r,today=dayKey()) {return !!r.attempts && !!r.due && r.due<=today;}
  function grade(state,id,correct,answer,today=dayKey()) {
    const before=record(state,id),r={...before,goodDays:[...before.goodDays]};
    r.attempts++; r.lastDay=today; r.lastAnswer=answer; r.lastCorrect=correct;
    if (correct) {
      r.correct++; if(!r.goodDays.includes(today))r.goodDays.push(today);
      r.level=Math.min(3,r.goodDays.length);
      if(r.wrongActive && r.goodDays.length>=2)r.wrongActive=false;
      r.due=addDays(today,r.level>=3?7:r.level===2?3:1);
    } else {
      r.wrong++; r.level=0; r.goodDays=[]; r.wrongActive=true; r.due=today;
    }
    state.records[id]=r;
    const a=state.activity[today] ||= {answers:0,correct:0,ids:[],newIds:[]};
    a.answers++; if(correct)a.correct++;
    if(!a.ids.includes(id))a.ids.push(id);
    if(!before.attempts && !a.newIds.includes(id))a.newIds.push(id);
    return r;
  }
  function stats(state,bank,today=dayKey()) {
    const records=bank.questions.map(q=>record(state,q.id));
    const attempted=records.filter(r=>r.attempts).length;
    const totalAttempts=records.reduce((a,r)=>a+r.attempts,0);
    const objective=bank.questions.filter(q=>q.type!=='essay').map(q=>record(state,q.id));
    const objectiveAttempts=objective.reduce((a,r)=>a+r.attempts,0),correct=objective.reduce((a,r)=>a+r.correct,0);
    const dates=Object.keys(state.activity).filter(k=>state.activity[k].answers>0).sort();
    let streak=0,cursor=today;
    if(!dates.includes(cursor))cursor=addDays(cursor,-1);
    while(dates.includes(cursor)){streak++;cursor=addDays(cursor,-1);}
    return {attempted,mastered:records.filter(r=>r.level>=3 && !r.wrongActive).length,wrong:records.filter(r=>r.wrongActive).length,
      due:records.filter(r=>isDue(r,today)).length,favorite:records.filter(r=>r.favorite).length,
      accuracy:objectiveAttempts?Math.round(correct/objectiveAttempts*100):null,totalAttempts,streak,
      today:state.activity[today]||{answers:0,correct:0,ids:[],newIds:[]},days:dates.length};
  }
  const shuffle = list => {const a=[...list]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  function daily(state,bank,today=dayKey()) {
    const day=planDay(state,today);
    const due=bank.questions.filter(q=>isDue(record(state,q.id),today)).sort((a,b)=>{
      const ar=record(state,a.id),br=record(state,b.id);
      return Number(br.wrongActive)-Number(ar.wrongActive)||ar.due.localeCompare(br.due);
    });
    let newQs=bank.questions.filter(q=>!record(state,q.id).attempts && q.paper<=Math.min(day,10));
    if(day>10)newQs=bank.questions.filter(q=>!record(state,q.id).attempts);
    // 不跳过积压新题，每日覆盖目标最多 51 道，全部题目仍可从题库自由练习。
    newQs=newQs.slice(0,51);
    const ids=[...new Set([...due,...newQs].map(q=>q.id))];
    return {ids,due:due.length,newCount:newQs.length,day};
  }
  function validateBackup(value,bank) {
    if(!value || value.app!=='知序' || value.version!==1 || !value.state || value.bankSha256!==bank.sourceSha256)throw Error('这不是当前题库的知序备份文件。');
    const s=value.state;
    if(!s.settings || !/^\d{4}-\d{2}-\d{2}$/.test(s.settings.startDate)|| !Number.isFinite(ordinal(s.settings.startDate)))throw Error('复习计划日期无效。');
    if(dayKey(new Date(s.settings.startDate+'T12:00:00'))!==s.settings.startDate)throw Error('复习计划日期无效。');
    const ids=new Set(bank.questions.map(q=>q.id));
    if(!s.records || typeof s.records!=='object'||Array.isArray(s.records))throw Error('答题记录格式无效。');
    const clean=fresh();
    clean.settings={...clean.settings,name:String(s.settings.name||'同学').slice(0,20),startDate:s.settings.startDate,
      theme:['sage','blue','rose'].includes(s.settings.theme)?s.settings.theme:'sage',font:s.settings.font==='large'?'large':'normal',
      batch:[5,10,20].includes(s.settings.batch)?s.settings.batch:10,shuffle:s.settings.shuffle!==false};
    for(const [id,r]of Object.entries(s.records)){
      if(!ids.has(id)||!r||typeof r!=='object')continue;
      for(const k of ['attempts','correct','wrong','level'])if(!Number.isInteger(r[k])||r[k]<0||r[k]>1000000)throw Error('答题数据包含无效数值。');
      if(r.correct+r.wrong!==r.attempts||r.level>3||!Array.isArray(r.goodDays)||r.goodDays.some(d=>typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))||r.level>r.goodDays.length)throw Error('答题进度数据不完整。');
      clean.records[id]={...record(clean,id),attempts:r.attempts,correct:r.correct,wrong:r.wrong,level:r.level,
        goodDays:[...new Set(r.goodDays)],wrongActive:!!r.wrongActive,favorite:!!r.favorite,note:String(r.note||'').slice(0,10000),draft:String(r.draft||'').slice(0,20000),
        due:typeof r.due==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.due)?r.due:undefined,
        lastDay:typeof r.lastDay==='string'?r.lastDay:undefined,lastAnswer:String(r.lastAnswer||'').slice(0,100),lastCorrect:!!r.lastCorrect,
        personalAnswer:typeof r.personalAnswer==='string'?r.personalAnswer:undefined};
    }
    if(s.activity && typeof s.activity==='object')for(const [d,a]of Object.entries(s.activity)){
      if(/^\d{4}-\d{2}-\d{2}$/.test(d)&&a&&Number.isInteger(a.answers)&&a.answers>=0&&Number.isInteger(a.correct)&&a.correct>=0&&a.correct<=a.answers)
        clean.activity[d]={answers:a.answers,correct:a.correct,ids:Array.isArray(a.ids)?a.ids.filter(id=>ids.has(id)):[],newIds:Array.isArray(a.newIds)?a.newIds.filter(id=>ids.has(id)):[]};
    }
    clean.sessions=Array.isArray(s.sessions)?s.sessions.slice(-100).filter(x=>x&&typeof x==='object'&&Array.isArray(x.wrongIds)).map(x=>({
      date:typeof x.date==='string'?x.date:'',title:String(x.title||'练习小结').slice(0,100),
      total:Number.isInteger(x.total)&&x.total>=0?x.total:0,correct:Number.isInteger(x.correct)&&x.correct>=0?x.correct:0,
      wrongIds:x.wrongIds.filter(id=>ids.has(id)),objectiveTotal:Number.isInteger(x.objectiveTotal)&&x.objectiveTotal>=0?x.objectiveTotal:0,
      objectiveCorrect:Number.isInteger(x.objectiveCorrect)&&x.objectiveCorrect>=0?x.objectiveCorrect:0,
      essayCount:Number.isInteger(x.essayCount)&&x.essayCount>=0?x.essayCount:0})):[];
    return clean;
  }
  return {dayKey,ordinal,addDays,fresh,planDay,record,isDue,grade,stats,shuffle,daily,validateBackup};
})();
if(typeof module!=='undefined')module.exports=StudyEngine;

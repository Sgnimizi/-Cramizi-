"""Build a standalone, offline-friendly, two-course review website."""
from pathlib import Path
import json,hashlib,shutil

ROOT=Path(__file__).resolve().parents[1]
APP=ROOT/'app';APP.mkdir(exist_ok=True)

def main():
    (ROOT/'verification/c-language').mkdir(parents=True,exist_ok=True)
    ai_path=ROOT/'data/bank.json';before=hashlib.sha256(ai_path.read_bytes()).hexdigest()
    c=json.loads((ROOT/'data/c-bank.json').read_text(encoding='utf-8'))
    ai=json.loads(ai_path.read_text(encoding='utf-8'))
    aiq=[]
    for q in ai['questions']:
        aiq.append(dict(q,chapter=f'ai{q["paper"]}',sourceGroup='papers',sourceLabel=f'原卷{q["paper"]}',gradeMode='self' if q['type']=='essay' else 'auto',keyPoint=next((t['memory'] for t in ai['concepts'] if t['id']==q.get('concept')),''),code='',notes=[q['note']] if q.get('note') else [],originalAnswer=q['answer']))
    topics=[dict(id=t['id'],title=t['title'],summary=t['memory'],rules=[t['core']],pitfall=t['trap'],code='',check='能用自己的话说出这个知识点，再辨认它的易错项吗？',checkAnswer=t['core'],pages=[],questionIds=[q['id'] for q in aiq if q.get('concept')==t['id']]) for t in ai['concepts']]
    ai_normalized=dict(id='cramizi-ai-'+ai['sourceSha256'],title='人工智能期末复习',questions=aiq,chapters=[dict(id=f'ai{i}',title=f'第{i}套原卷',group='papers',count=sum(q['paper']==i for q in aiq)) for i in range(1,11)],topics=topics,sourceLinks=[dict(title='原题库',href='materials/人工智能基础-十卷题库合集-含答案与解析.docx')])
    c['sourceLinks']=[dict(title='345题合订本',href='materials/'+c['sources'][0]['name']),dict(title='知识点PDF',href='materials/'+c['sources'][1]['name']),dict(title='期末试卷PDF',href='materials/'+c['sources'][2]['name'])]
    banks={'c':c,'ai':ai_normalized}
    for subject in ['psych','ethics']:
        banks[subject]=json.loads((ROOT/'data'/f'{subject}-bank.json').read_text(encoding='utf-8'))
    src=ROOT/'src/review'
    html=(src/'index.html').read_text(encoding='utf-8')
    for k,value in {'STYLE':(src/'style.css').read_text(encoding='utf-8'),'BANK':json.dumps(banks,ensure_ascii=False,separators=(',',':')).replace('</','<\\/'),'ENGINE':(src/'engine.js').read_text(encoding='utf-8'),'APP':(src/'app.js').read_text(encoding='utf-8')}.items():html=html.replace('/*__'+k+'__*/',value)
    html=html.replace('/*__NATIVE__*/',(src/'native-runtime.js').read_text(encoding='utf-8'))
    assert '/*__' not in html
    # Retain the previous interface as a separate optional page, once only.
    legacy=APP/'ai-legacy.html'
    if not legacy.exists() and (APP/'index.html').exists():shutil.copy2(APP/'index.html',legacy)
    for name in ['index.html','离线刷题.html','C语言期末复习.html']:(APP/name).write_text(html,encoding='utf-8')
    materials=APP/'materials';materials.mkdir(exist_ok=True)
    # Original course documents are not distributed; the organized banks are already embedded.
    rev=hashlib.sha256(html.encode()).hexdigest()[:12]
    shutil.copy2(APP/'brand-mark.svg',APP/'icon.svg')
    assets=['./','./index.html','./离线刷题.html','./C语言期末复习.html','./manifest.webmanifest','./brand-mark.svg','./icon.svg','./icon-192.png','./icon-512.png','./vocab/','./vocab/index.html','./vocab/sw.js']
    assets += ['./vocab/'+p.relative_to(APP/'vocab').as_posix() for p in (APP/'vocab/vendor').rglob('*') if p.is_file()]
    assets += ['./materials/'+s['name'] for s in c['sources']]
    sw="""const CACHE='cramizi-review-__REV__';
const ASSETS=__ASSETS__;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>(k.startsWith('cramizi-review-')||k.startsWith('cramizi-ai-')||k.startsWith('zhixu-review-')||k.startsWith('zhixu-ai-'))&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r}).catch(()=>caches.match(e.request)));});
"""
    (APP/'sw.js').write_text(sw.replace('__REV__',rev).replace('__ASSETS__',json.dumps(assets,ensure_ascii=False)),encoding='utf-8')
    manifest=dict(name='Cramizi · 期末复习',short_name='Cramizi',id='./',start_url='./#/c/practice',scope='./',display='standalone',background_color='#f7f8fa',theme_color='#d4ecd6',lang='zh-CN',description='Cram（突击复习）+ mizi（你的尾巴）：C语言、人工智能、心理、思法与英语词汇学习',icons=[dict(src=f'icon-{n}.png',sizes=f'{n}x{n}',type='image/png') for n in [192,512]])
    (APP/'manifest.webmanifest').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    (APP/'发布说明.txt').write_text('Cramizi 网页版发布包\n\n入口文件：index.html\n\n将本目录内全部文件一并上传到任意支持静态网站的 HTTPS 托管服务，然后分享首页链接即可。不要只上传 index.html；词汇模块、离线词典、OCR 模型、题库和图片都随包提供。\n\n首次访问需要联网加载页面并完成离线缓存，之后可离线使用。每个人的练习进度保存在自己的浏览器或设备中，不会自动在不同设备间同步。\n',encoding='utf-8')
    assert hashlib.sha256(ai_path.read_bytes()).hexdigest()==before
    (ROOT/'verification/c-language/build.json').write_text(json.dumps(dict(cQuestions=len(c['questions']),aiQuestions=len(aiq),topics=len(c['topics']),aiBankUnchanged=True,aiSha256=before,revision=rev),ensure_ascii=False,indent=2),encoding='utf-8')
    shutil.make_archive(str(ROOT/'Cramizi-网页分享包'),'zip',APP)
    print(f'Built review website: {len(c["questions"])} C questions, {len(aiq)} unchanged AI questions; {len(html.encode())} bytes')
if __name__=='__main__':main()

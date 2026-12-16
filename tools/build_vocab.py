from pathlib import Path
import json,hashlib,zipfile,shutil,csv,io
ROOT=Path(__file__).resolve().parents[1];APP=ROOT/'app';OUT=APP/'vocab';SRC=ROOT/'src/review'
def main():
    OUT.mkdir(parents=True,exist_ok=True)
    (ROOT/'verification/vocab').mkdir(parents=True,exist_ok=True)
    seed=json.loads((ROOT/'data/vocab-seed.json').read_text(encoding='utf-8'))
    assert len(seed['entries'])>4000
    html=(SRC/'vocab.html').read_text(encoding='utf-8')
    for k,v in {'STYLE':(SRC/'style.css').read_text(encoding='utf-8'),'VOCAB_STYLE':(SRC/'vocab.css').read_text(encoding='utf-8'),'VOCAB_SEED':json.dumps(seed,ensure_ascii=False,separators=(',',':')).replace('</','<\\/'),'VOCAB_ENGINE':(SRC/'vocab-engine.js').read_text(encoding='utf-8'),'VOCAB_IO':(SRC/'vocab-io.js').read_text(encoding='utf-8'),'VOCAB_APP':(SRC/'vocab-app.js').read_text(encoding='utf-8')}.items():html=html.replace('/*__'+k+'__*/',v)
    html=html.replace('/*__NATIVE__*/',(SRC/'native-runtime.js').read_text(encoding='utf-8'))
    assert '/*__' not in html
    for name in ['index.html','英语词汇与听写.html']:(OUT/name).write_text(html,encoding='utf-8')
    template=io.StringIO();w=csv.writer(template)
    fields=['book','unit','type','english','meaning','pos','phonetic','example','example_translation','accepted_answers','mnemonic','collocations']
    w.writerow(fields)
    for e in seed['entries'][-24:-20]:w.writerow([e.get(k,'') for k in fields])
    (OUT/'词表导入模板.csv').write_text('\ufeff'+template.getvalue(),encoding='utf-8')
    # Offer the corresponding vocabulary module source alongside the open-source dictionary.
    with zipfile.ZipFile(OUT/'词汇模块源码.zip','w',zipfile.ZIP_DEFLATED) as z:
        for name in ['vocab.html','vocab.css','vocab-app.js','vocab-engine.js','vocab-io.js','style.css','native-runtime.js']:z.write(SRC/name,'src/'+name)
        z.write(ROOT/'tools/build_vocab.py','tools/build_vocab.py')
        z.write(ROOT/'data/vocab-seed.json','data/vocab-seed.json')
        z.write(OUT/'第三方许可.txt','第三方许可.txt')
        z.write(ROOT/'LICENSE','LICENSE-MIT')
        z.write(ROOT/'LICENSES/GPL-3.0.txt','LICENSE-GPL-3.0')
        z.write(ROOT/'tools/test_vocab.cjs','tests/test_vocab.cjs')
        z.writestr('README.md','本包包含Cramizi词汇模块对应源代码、公开四六级词表及第三方许可。词表参见Qwerty Learner项目；其GPL v3许可完整保留。OCR采用Tesseract.js与本地中英文模型。构建时将src中的占位标记替换为对应文件内容，vendor放置脚本与模型。网页核心背词/听写无需服务，OCR需http/https服务。')
    rev=hashlib.sha256(html.encode()).hexdigest()[:12]
    assets=['./','./index.html','./英语词汇与听写.html']
    assets+=['./'+p.relative_to(OUT).as_posix() for p in (OUT/'vendor').rglob('*') if p.is_file()]
    sw="""const CACHE='cramizi-vocab-__REV__',ASSETS=__ASSETS__;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>(k.startsWith('cramizi-vocab-')||k.startsWith('zhixu-vocab-'))&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r}).catch(()=>caches.match(e.request)));});
"""
    (OUT/'sw.js').write_text(sw.replace('__REV__',rev).replace('__ASSETS__',json.dumps(assets,ensure_ascii=False)),encoding='utf-8')
    # Rebuild static package only after both course and vocab builders have completed.
    (ROOT/'verification/vocab/build.json').write_text(json.dumps(dict(words=len(seed['entries']),revision=rev,htmlBytes=len(html.encode()),assets=len(assets)),ensure_ascii=False,indent=2),encoding='utf-8')
    print('Vocabulary built:',len(seed['entries']),'entries; local OCR assets included')
if __name__=='__main__':main()

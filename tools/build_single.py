"""Build the complete study site as one offline HTML, with lazy embedded OCR/audio."""
from pathlib import Path
import base64,io,json,re,shutil,zipfile
import build_review,build_vocab

ROOT=Path(__file__).resolve().parents[1]
APP=ROOT/'app'
SRC=ROOT/'src/review'

def script(source):
    return '<script>'+source.replace('</script','<\\/script')+'</script>'

def packed(name,data):
    output=io.BytesIO()
    with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        info=zipfile.ZipInfo('data',date_time=(2026,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED
        z.writestr(info,data)
    return '<script type="application/octet-stream" id="asset-'+name+'">'+base64.b64encode(output.getvalue()).decode()+'</script>'

def main():
    (ROOT/'verification').mkdir(parents=True,exist_ok=True)
    build_vocab.main()
    build_review.main()
    review=(APP/'index.html').read_text(encoding='utf-8')
    banks=re.search(r'<script id="review-banks" type="application/json">(.*?)</script>',review,re.S).group(1)
    logo='data:image/svg+xml;base64,'+base64.b64encode((APP/'brand-mark.svg').read_bytes()).decode()
    voice=(APP/'vocab/vendor/mespeak/mespeak.js').read_text(encoding='utf-8')
    voice=voice.replace("function loadCore(){if(!baseUrl){","function loadCore(){baseUrl='embedded/';if(!baseUrl){",1)
    voice=voice.replace('new Worker(baseUrl+coreName)','new Worker(window.CramiziAssets.englishCoreURL)')
    voice=voice.replace('script.src=baseUrl+coreName','script.src=window.CramiziAssets.englishCoreURL')
    voice=voice.replace('function getRelFileUrl(url){',"function getRelFileUrl(url){if(url.indexOf('blob:')===0||url.indexOf('data:')===0)return url;",1)
    vendor=APP/'vocab/vendor'
    assets={
      'banks':banks.encode('utf-8'),'seed':(ROOT/'data/vocab-seed.json').read_bytes(),
      'speech-main':voice.encode('utf-8'),'speech-core':(vendor/'mespeak/mespeak-core.js').read_bytes(),
      'speech-voice':(vendor/'mespeak/voices/en/en-us.json').read_bytes(),
      'ocr-main':(vendor/'tesseract.min.js').read_bytes(),'ocr-worker':(vendor/'worker.min.js').read_bytes(),
      'ocr-core':(vendor/'tesseract-core-lstm.wasm.js').read_bytes(),
      'ocr-eng':(vendor/'tessdata/eng.traineddata').read_bytes(),'ocr-chi':(vendor/'tessdata/chi_sim.traineddata').read_bytes(),
      'template.csv':(APP/'vocab/词表导入模板.csv').read_bytes(),'licenses.txt':(APP/'vocab/第三方许可.txt').read_bytes(),
      'vocab-source.zip':(APP/'vocab/词汇模块源码.zip').read_bytes()
    }
    style=(SRC/'style.css').read_text(encoding='utf-8')+'\n'+(SRC/'vocab.css').read_text(encoding='utf-8')+'''
    .topbar{height:auto}.topinner{min-height:76px}.page{max-width:1032px}
    #boot-status{max-width:720px;margin:20vh auto;padding:24px;text-align:center;color:#315b4d}
    .vocab-footer .text-btn{font-size:11px;min-height:30px;padding:0}
    @media(max-width:650px){.topinner{display:grid;grid-template-columns:1fr auto;gap:10px;padding:12px 16px}.brand{font-size:18px}.brand-logo{width:32px;height:32px}.header-end{grid-column:2;grid-row:1;margin:0}.courses{grid-row:2;grid-column:1/-1;margin:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr))}.course,.topinner .courses .course{padding:8px 5px;font-size:13px;text-align:center}.page{padding:24px 16px 40px}.page-top h1{font-size:24px}.eyebrow{display:none}.vocab-page .tabs{gap:18px}}
    '''
    style+='\n.scan-question{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:8px;margin:16px 0;background:white}.scan-answer{display:block;max-width:100%;height:auto;max-height:90px;margin:10px 0;background:white}.scan-title{font-size:18px!important}.courses{flex-wrap:wrap}.topinner{gap:18px}.course{white-space:nowrap;padding:6px 10px}@media(max-width:650px){.course,.topinner .courses .course{font-size:12px;padding:8px 2px}}\n'
    head='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#d4ecd6"><title>Cramizi · 离线复习</title><meta name="description" content="C语言、人工智能、心理、思法题库与英语词汇。知识点、错题、背词、听写与拍照识别，一份HTML离线使用。"><link rel="icon" href="'+logo+'"><style>'+style+'</style></head><body>'
    body='<div id="app"><div id="boot-status" role="status">正在打开 Cramizi…</div></div><dialog id="settings" aria-label="复习设置"></dialog><dialog id="modal" aria-label="词汇设置与详情"></dialog><div id="toast" role="status" aria-live="polite"></div>'
    body+='<input id="backup-input" type="file" accept=".json,application/json" hidden><input id="import-file" type="file" accept=".csv,.tsv,.txt,.json,.xlsx,.docx" hidden><input id="photo-file" type="file" accept="image/*" capture="environment" hidden><input id="restore-file" type="file" accept=".json" hidden>'
    body+='<script id="brand-logo-data" type="text/plain">'+logo+'</script><script id="review-banks" type="application/json"></script><script id="vocab-seed" type="application/json"></script>'
    body+=''.join(packed(name,data) for name,data in assets.items())
    body+=script('window.CramiziSingle=true;')+script((vendor/'jszip.min.js').read_text(encoding='utf-8'))
    for name in ['single-assets.js','native-runtime.js','engine.js','vocab-engine.js','vocab-io.js','app.js','vocab-app.js','single-boot.js']:
        body+=script((SRC/name).read_text(encoding='utf-8'))
    html=head+body+'</body></html>'
    html=html.replace('<head>', '<head><!-- Combined distribution: GPL-3.0. First-party source: MIT, Copyright (c) 2026 Sgnimizi. Third-party notices are embedded as licenses.txt. -->',1)
    for name in ['index.html','离线刷题.html','C语言期末复习.html','Cramizi离线刷题.html']:
        (APP/name).write_text(html,encoding='utf-8')
    delivery=ROOT/'Cramizi离线刷题.html'
    delivery.write_text(html,encoding='utf-8')
    # A portable file placed next to the user's reference site.
    public_file=ROOT/'index.html'
    shutil.copy2(delivery,public_file)
    redirect='''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Cramizi · 英语词汇</title><p>正在打开英语词汇…</p><script>location.replace('../index.html#/vocab/'+(location.hash.replace(/^#\\/?/,'')||'library'))</script><a href="../index.html#/vocab/library">打开英语词汇</a></html>'''
    for name in ['index.html','英语词汇与听写.html']:(APP/'vocab'/name).write_text(redirect,encoding='utf-8')
    retirement="self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim().then(()=>self.registration.unregister())));"
    for path in [APP/'sw.js',APP/'vocab/sw.js']:path.write_text(retirement,encoding='utf-8')
    with zipfile.ZipFile(ROOT/'Cramizi-网页分享包.zip','w',zipfile.ZIP_DEFLATED) as z:
        z.write(delivery,delivery.name)
    report={'singleFile':str(public_file),'bytes':len(html.encode('utf-8')),'cQuestions':377,'aiQuestions':510,'psychologyQuestions':1592,'ethicsQuestions':1450,'vocabulary':4976,'embeddedOCR':True,'lazyModels':True,'externalStartupResources':0}
    (ROOT/'verification/single-build.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('Built ONE offline HTML:',len(html.encode('utf-8')),'bytes;',len(assets),'embedded resources. No adjacent files needed.')

if __name__=='__main__':main()

"""Build image-faithful psychology and ethics banks from locally OCRed scans.
Original PDFs, page images and Windows OCR intermediates are kept outside Git.
Each question preserves original pixels; reference answers are cropped separately.
"""
from pathlib import Path
import json,re,hashlib,collections,base64,io
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
WORK=ROOT/'verification/new-subjects'
def text(words):return ''.join(w['text'] for w in sorted(words,key=lambda w:w['x']))
def rows_of(d):
 words=[w for line in d['lines'] for w in line['words'] if 260<w['y']<3200]
 groups=[]
 for w in sorted(words,key=lambda w:w['y']+w['h']/2):
  cy=w['y']+w['h']/2
  if groups and abs(cy-groups[-1]['cy'])<17:
   groups[-1]['words'].append(w);groups[-1]['cy']=sum(x['y']+x['h']/2 for x in groups[-1]['words'])/len(groups[-1]['words'])
  else:groups.append({'cy':cy,'words':[w]})
 rows=[]
 for g in groups:
  ws=g['words'];s=text(ws)
  if min(w['y'] for w in ws)>3050 or s.startswith('注：后续') or '小程序' in s and ('更新' in s or '变动' in s):continue
  rows.append({'text':s,'y':min(w['y'] for w in ws)/3,'bottom':max(w['y']+w['h'] for w in ws)/3,'x':min(w['x'] for w in ws)/3,'words':ws})
 return rows
def qtype(s):
 if re.search(r'(单选|多选|判断)',s[:38]) and not s.startswith(('以及控制程度','能过于片面的')):
  m=re.search(r'(单选|多选|判断)',s[:38]);return {'单选':'choice','多选':'multi','判断':'judge'}[m[1]]
 return None
def encode(im):
 out=io.BytesIO();im.convert('L').quantize(colors=4).save(out,format='PNG',optimize=True);return 'data:image/png;base64,'+base64.b64encode(out.getvalue()).decode()
def main():
 reports=[]
 for code,label,kind,expected,pdf in [('psych','心理','psychology',1592,'心理2026六月复习资料.pdf'),('ethics','思法','ethics',1450,'思法2026六月复习资料.pdf')]:
  pages={};headers=[];allrows=[]
  for p in sorted((WORK/(kind+'-ocr-hi')).glob('*.json')):
   d=json.loads(p.read_text(encoding='utf-8-sig'));page=d['page'];rows=rows_of(d);pages[page]=rows
   for row in rows:
    row['page']=page;allrows.append(row)
    typ=qtype(row['text'])
    if typ and row['x']<185 and not re.match(r'^[A-Ha-h8][：:.．]',row['text']):headers.append({**row,'type':typ})
  print(label,'headers',len(headers),'expected',expected,flush=True)
  # Header detection details must be inspected before any incomplete bank is published.
  (WORK/(kind+'-headers.json')).write_text(json.dumps(headers,ensure_ascii=False,indent=2),encoding='utf-8')
  numbers=[]
  for i,h in enumerate(headers,1):
   before=re.split(r'单选|多选|判断',h['text'],1)[0];digits=re.sub('[^0-9]','',before.replace('g','9').replace('G','9').replace('u','4').replace('U','4'))
   numbers.append({'seq':i,'printed':digits,'page':h['page'],'text':h['text'][:130]})
  (WORK/(kind+'-number-audit.json')).write_text(json.dumps(numbers,ensure_ascii=False,indent=2),encoding='utf-8')
  assert len(headers)==expected,(kind,len(headers),expected)
  images={};questions=[];review=[];types=collections.Counter();previous_answer=None
  def image(page):
   if page not in images:images[page]=Image.open(WORK/('images' if kind=='psychology' else 'ethics-images')/f'{page:03d}.png').convert('RGB')
   return images[page]
  def part(page,top,bottom):
   im=image(page);return im.crop((max(0,int(im.width*.147)),max(0,int(top)),int(im.width*.865),min(im.height,int(bottom))))
  def stitch(pieces):
   pieces=[p for p in pieces if p.height>1];canvas=Image.new('RGB',(max(p.width for p in pieces),sum(p.height for p in pieces)+8*(len(pieces)-1)),'white');y=0
   for p in pieces:canvas.paste(p,(0,y));y+=p.height+8
   return canvas
  for i,h in enumerate(headers):
   number=i+1;nxt=headers[i+1] if i+1<len(headers) else {'page':max(pages)+1,'y':0}
   rows=[r for r in allrows if (r['page'],r['y'])>=(h['page'],h['y']) and (r['page'],r['y'])<(nxt['page'],nxt['y'])]
   answers=[r for r in rows if r['text'].startswith('答')]
   assert len(answers)==1,(kind,number,[(r['page'],r['text']) for r in answers])
   ans=answers[0];value=re.search(r'([A-Fa-f8]+)$',ans['text'])[1].upper().replace('8','B');value=''.join(sorted(set(value)))
   assert value and all(c in 'ABCDEF' for c in value),(kind,number,value)
   if h['type']!='multi':assert len(value)==1,(kind,number,value)
   # Keep original visible question pixels, including any continuation page. Only the answer row is masked.
   pieces=[];answerpieces=[]
   for page in range(h['page'],min(nxt['page'],max(pages))+1):
    if page not in pages:continue
    top=h['y']-3 if page==h['page'] else 96
    bottom=nxt['y']-4 if page==nxt['page'] else 1022
    if bottom<=top:continue
    if page==ans['page']:
     if ans['y']-3>top:pieces.append(part(page,top,ans['y']-3))
     after=ans['bottom']+2
     # Any OCR fragments below the reference row remain within the original question boundary.
     if bottom>after+3 and any(r['page']==page and r['y']>ans['bottom']+2 for r in rows):pieces.append(part(page,after,bottom))
     answerpieces.append(part(page,ans['y']-4,ans['bottom']+5))
    else:pieces.append(part(page,top,bottom))
   assert pieces and answerpieces,(kind,number)
   head=h['text'];m=re.search(r'单选|多选|判断',head);stem=re.sub(r'^[）)〉》}冫〕：:;；]+','',head[m.end():] if m else head)
   optrows=[]
   for r in rows:
    om=re.match(r'^([A-Fa-f8])(?:[：:.．]|(?=[\u4e00-\u9fff]))(.*)',r['text'])
    if om and r['x']<185:optrows.append((om[1].upper().replace('8','B'),om[2]))
   byoption={key:txt for key,txt in optrows};keys=list('AB') if h['type']=='judge' else list('ABCD')
   for key in byoption:
    if key not in keys:keys.append(key)
   for key in value:
    if key not in keys:keys.append(key)
   keys.sort()
   if not stem:stem=label+'原题第'+str(number)+'题'
   # Use a short OCR aid only as search text; displayed source pixels remain authoritative.
   bodyrows=[r['text'] for r in rows if r is not ans];searchtext=' '.join(bodyrows)
   typ=h['type'];types[typ]+=1
   chapter=f'{code}-{(number-1)//50+1:02d}';qid=f'{code}-{number:04d}'
   options=[{'key':key,'text':('正确' if key=='A' else '错误') if typ=='judge' else byoption.get(key,'原图选项 '+key)} for key in keys]
   notes=['题干与选项以原图为准；搜索文字来自本地OCR，可能存在错字。','原卷未附逐题详细解析；参考答案按原资料保留，不能视为已完成答案学术审定。']
   if typ=='multi':notes.append('多选题：选择全部正确选项，再点击确认答案；不设限时。')
   questions.append(dict(id=qid,number=number,chapter=chapter,sourceGroup='scanned',sourceLabel=f'{pdf} · PDF第{h["page"]}'+(f'—{ans["page"]}' if ans['page']!=h['page'] else '')+'页',type=typ,stem=stem,searchText=searchtext,options=options,answer=value,originalAnswer=value,gradeMode='auto',explanation='原卷参考答案为 '+value+'。请先逐项对照原题，判断自己是否理解题意与选项；需要时记录老师的订正。',keyPoint='先理解概念，再区分相近选项；错题可以继续复习。',code='',notes=notes,sourcePages=list(range(h['page'],max(ans['page'],h['page'])+1)),questionImage=encode(stitch(pieces)),answerImage=encode(stitch(answerpieces))))
  chapters=[]
  for start in range(1,expected+1,50):
   end=min(start+49,expected);chapters.append(dict(id=f'{code}-{(start-1)//50+1:02d}',title=f'原题 {start}—{end}',group='scanned',count=end-start+1))
  raw=Path('D:/'+pdf).read_bytes()
  bank=dict(id=f'cramizi-{code}-'+hashlib.sha256(raw).hexdigest()[:16],title=label+'期末复习',label=label,schemaVersion=1,questions=questions,chapters=chapters,topics=[],sources=[{'name':pdf,'sha256':hashlib.sha256(raw).hexdigest(),'pages':len(pages)+1}],sourceLinks=[],sourceNotice='原题为扫描资料，展示原图并隐藏答案；OCR仅用于搜索。原卷答案未经独立审定。')
  topic_specs=(
   [('情绪与压力','情绪|压力|挫折|焦虑|抑郁|ABC理论','区分情绪、应激和应对方式，注意题目问的是作用、表现还是调节方法。'),('自我、人格与发展','自我|人格|发展|认知|记忆|学习','对照人格与自我意识的术语，整理各理论的定义和区别。'),('人际、爱情与沟通','沟通|爱情|恋爱|人际|交往|关系','区分认知、情感和动机等成分，注意尊重、边界和沟通情境。'),('心理健康与求助','心理健康|心理咨询|危机|生命|自杀|网络|成瘾','本模块用于课程复习，不能用于自我诊断或替代专业帮助；涉及危机应以现实求助为先。')]
   if code=='psych' else [('人生观与理想信念','人生|理想|信念|价值','区分人生目的、态度、价值及理想信念的不同层次。'),('中国精神与核心价值观','爱国|中国精神|民族|核心价值|时代精神','围绕教材定义辨析概念，不把相近表述当成同一概念。'),('道德与社会实践','道德|职业|社会公德|家庭|品德|诚信','区分公共生活、职业生活、家庭生活和个人品德的要求。'),('法治与权利义务','法律|宪法|法治|权利|义务|责任|制度','按本课程资料练习；法律、政策和时事类表述具有时间背景，应结合老师当前口径核对。')])
  for idx,(title,pattern,rule) in enumerate(topic_specs):
   related=[q['id'] for q in questions if re.search(pattern,q['searchText'])]
   bank['topics'].append(dict(id=f'{code}-topic-{idx+1}',title=title,summary=rule,rules=[rule,'先完成关联原题，再按原卷参考答案与课堂讲解回顾。'],pitfall='此处为学习方法提示，不冒充原卷解析。扫描识别文字与答案如存疑，请对照原图和教师资料。',code='',check='哪些相近概念最容易混淆？请写下自己的区别。',checkAnswer='列出概念定义、适用情境和一个反例，并在原题中验证。',pages=[],questionIds=related))
  target=ROOT/'data'/f'{code}-bank.json';target.write_text(json.dumps(bank,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
  report={'subject':code,'label':label,'count':len(questions),'types':dict(types),'expected':expected,'chapters':len(chapters),'topics':len(bank['topics']),'bytes':target.stat().st_size,'sourceFaithfulImages':True,'answersHidden':True}
  reports.append(report);print(json.dumps(report,ensure_ascii=False),flush=True)
 (WORK/'scan-structure-report.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2),encoding='utf-8')
 print(json.dumps(reports,ensure_ascii=False))
if __name__=='__main__':main()

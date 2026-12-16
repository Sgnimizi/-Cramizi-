from pathlib import Path
import shutil,json,hashlib
ROOT=Path(__file__).resolve().parents[1]
project=ROOT/'harmonyos'
raw=project/'entry/src/main/resources/rawfile'
raw.mkdir(parents=True,exist_ok=True)
for file in (ROOT/'app').rglob('*'):
 if not file.is_file():continue
 target=raw/file.relative_to(ROOT/'app');target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(file,target)
for directory in [project/'AppScope/resources/base/media',project/'entry/src/main/resources/base/media']:
 directory.mkdir(parents=True,exist_ok=True)
 shutil.copy2(ROOT/'app/icon-512.png',directory/'app_icon.png')
bank=json.loads((ROOT/'data/bank.json').read_text(encoding='utf-8'))
checks={'questions':len(bank['questions']),'embeddedPageSha256':hashlib.sha256((raw/'index.html').read_bytes()).hexdigest(),
 'sharedPageSynced':(raw/'index.html').read_bytes()==(ROOT/'app/index.html').read_bytes(),
 'nativeCompilation':'requires_rebuild_after_sync','deviceInstallation':'requires_verification_of_rebuilt_content'}
(ROOT/'verification/harmony-project-audit.json').write_text(json.dumps(checks,ensure_ascii=False,indent=2),encoding='utf-8')
print('HarmonyOS content synchronized; rebuild and verify the synchronized version before delivery.')

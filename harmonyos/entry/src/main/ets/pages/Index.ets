import { webview } from '@kit.ArkWeb';
import { common } from '@kit.AbilityKit';
import { fileIo as fs, picker, fileUri } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';
import { image } from '@kit.ImageKit';
import { photoAccessHelper } from '@kit.MediaLibraryKit';
import { camera, cameraPicker } from '@kit.CameraKit';
import { textRecognition } from '@kit.CoreVisionKit';
import { textToSpeech } from '@kit.CoreSpeechKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { promptAction } from '@kit.ArkUI';

const MAX_BACKUP_BYTES: number = 25 * 1024 * 1024;
interface SelectedFile { name: string; base64: string; mime: string; }

// 桥只向安装包内的本地页面提供，应用不申请互联网或广泛存储权限。
class StudyBridge {
  private context: common.UIAbilityContext;
  private controller: webview.WebviewController;
  private english?: textToSpeech.TextToSpeechEngine;
  private chinese?: textToSpeech.TextToSpeechEngine;
  private activeSpeech: string = '';
  private speechSerial: number = 0;

  constructor(context: common.UIAbilityContext, controller: webview.WebviewController) {
    this.context = context;
    this.controller = controller;
  }

  private fileFor(key: string): string {
    if (!['zhixu-ai-v1', 'zhixu-welcomed', 'cramizi-review-c-v1', 'cramizi-review-ai-v1', 'cramizi-review-settings', 'cramizi-vocab-v1', 'zhixu-review-c-v1', 'zhixu-review-ai-v1', 'zhixu-review-settings', 'zhixu-vocab-v1'].includes(key)) {
      throw new Error('Unsupported storage key');
    }
    return this.context.filesDir + '/' + key + '.json';
  }

  getItem(key: string): string {
    const path = this.fileFor(key);
    for (const suffix of ['', '.previous']) {
      try {
        const text = fs.readTextSync(path + suffix);
        if (key === 'zhixu-ai-v1') { JSON.parse(text); }
        return text;
      } catch (_) {}
    }
    return '';
  }

  setItem(key: string, value: string): boolean {
    if (value.length > MAX_BACKUP_BYTES) { return false; }
    const path = this.fileFor(key);
    let file: fs.File | undefined;
    try {
      if (key === 'zhixu-ai-v1') { JSON.parse(value); }
      file = fs.openSync(path + '.tmp', fs.OpenMode.CREATE | fs.OpenMode.READ_WRITE | fs.OpenMode.TRUNC);
      fs.writeSync(file.fd, value);
      fs.fsyncSync(file.fd);
      fs.closeSync(file);
      file = undefined;
      try { fs.copyFileSync(path, path + '.previous'); } catch (_) {}
      fs.renameSync(path + '.tmp', path);
      return true;
    } catch (_) {
      if (file !== undefined) { try { fs.closeSync(file); } catch (_) {} }
      return false;
    }
  }

  private message(text: string): void {
    this.controller.runJavaScript('window.ZhixuApp && window.ZhixuApp.notify(' + JSON.stringify(text) + ');').catch(() => {});
  }

  private reply(id: string, ok: boolean, payload: Object | string | boolean): void {
    this.controller.runJavaScript('window.ZhixuNativeResult && window.ZhixuNativeResult(' + JSON.stringify(id) + ',' + JSON.stringify(ok) + ',' + JSON.stringify(payload) + ');').catch(() => {});
  }

  private readBytes(uri: string): ArrayBuffer {
    const file = fs.openSync(uri, fs.OpenMode.READ_ONLY);
    try {
      const size = fs.statSync(file.fd).size;
      if (size <= 0 || size > MAX_BACKUP_BYTES) { throw new Error('文件为空或超过25MB'); }
      const buffer = new ArrayBuffer(size);
      let offset = 0;
      while (offset < size) {
        const part = new ArrayBuffer(size - offset);
        const n = fs.readSync(file.fd, part);
        if (n <= 0) { throw new Error('文件读取不完整'); }
        new Uint8Array(buffer).set(new Uint8Array(part, 0, n), offset);
        offset += n;
      }
      return buffer;
    } finally { fs.closeSync(file); }
  }

  selectFile(id: string): void {
    const options = new picker.DocumentSelectOptions();
    options.maxSelectNumber = 1;
    new picker.DocumentViewPicker(this.context).select(options).then((uris: Array<string>) => {
      if (!uris.length) { this.reply(id, false, '已取消选择文件'); return; }
      try {
        const bytes = this.readBytes(uris[0]);
        const name = decodeURIComponent(uris[0].split('/').pop() || 'import.json');
        const selected: SelectedFile = { name: name, base64: new util.Base64Helper().encodeToStringSync(new Uint8Array(bytes)), mime: 'application/octet-stream' };
        this.reply(id, true, selected);
      } catch (_) { this.reply(id, false, '文件读取失败，请选择25MB内的词表或备份'); }
    }).catch(() => { this.reply(id, false, '未选择文件'); });
  }

  selectPhoto(id: string): void {
    promptAction.showActionMenu({ title: '选择词表或听写作业照片', buttons: [
      { text: '拍照', color: '#315B4D' }, { text: '从相册选择', color: '#315B4D' }
    ] }).then(async (result) => {
      let uri: string = '';
      if (result.index === 0) {
        const path = this.context.cacheDir + '/zhixu-photo.jpg';
        const output = fs.openSync(path, fs.OpenMode.CREATE | fs.OpenMode.READ_WRITE | fs.OpenMode.TRUNC);
        fs.closeSync(output);
        const captured = await cameraPicker.pick(this.context, [cameraPicker.PickerMediaType.PHOTO], {
          cameraPosition: camera.CameraPosition.CAMERA_POSITION_BACK, saveUri: fileUri.getUriFromPath(path)
        });
        if (captured.resultCode !== 0) { throw new Error('拍照已取消'); }
        uri = captured.resultUri;
      } else {
        const options = new photoAccessHelper.PhotoSelectOptions();
        options.MIMEType = photoAccessHelper.PhotoViewMIMETypes.IMAGE_TYPE;
        options.maxSelectNumber = 1;
        const selected = await new photoAccessHelper.PhotoViewPicker().select(options);
        if (!selected.photoUris.length) { throw new Error('未选择照片'); }
        uri = selected.photoUris[0];
      }
      const bytes = this.readBytes(uri);
      this.reply(id, true, 'data:image/jpeg;base64,' + new util.Base64Helper().encodeToStringSync(new Uint8Array(bytes)));
    }).catch(() => { this.reply(id, false, '已取消或无法读取照片'); });
  }

  recognizeImage(id: string, data: string): void {
    this.ocr(id, data);
  }

  private async ocr(id: string, data: string): Promise<void> {
    let source: image.ImageSource | undefined;
    let pixel: image.PixelMap | undefined;
    try {
      const encoded = data.substring(data.indexOf(',') + 1);
      if (encoded.length > MAX_BACKUP_BYTES * 2) { throw new Error('图片过大'); }
      const decoded = new util.Base64Helper().decodeSync(encoded);
      source = image.createImageSource(decoded.buffer as ArrayBuffer);
      pixel = await source.createPixelMap({ desiredPixelFormat: image.PixelMapFormat.RGBA_8888 });
      const result = await textRecognition.recognizeText({ pixelMap: pixel });
      this.reply(id, true, result.value);
      hilog.info(0x0000, 'Zhixu', 'OCR completed, characters=%{public}d', result.value.length);
    } catch (_) { this.reply(id, false, '系统识字未完成，请换清晰照片后重试'); }
    finally { if (pixel) { pixel.release(); } if (source) { source.release(); } }
  }

  speak(id: string, text: string, language: string, rate: number): void {
    this.synthesize(id, text, language, rate);
  }

  stopSpeech(): void {
    this.speechSerial++;
    if (this.english) { this.english.stop(); }
    if (this.chinese) { this.chinese.stop(); }
    if (this.activeSpeech) { this.reply(this.activeSpeech, true, false); this.activeSpeech = ''; }
  }

  private async synthesize(id: string, text: string, language: string, rate: number): Promise<void> {
    this.stopSpeech();
    const serial = this.speechSerial;
    this.activeSpeech = id;
    try {
      let engine = language === 'zh' ? this.chinese : this.english;
      if (!engine) {
        engine = await textToSpeech.createEngine({ language: language === 'zh' ? 'zh-CN' : 'en-US', person: language === 'zh' ? 0 : 8, online: 1 });
        if (language === 'zh') { this.chinese = engine; } else { this.english = engine; }
      }
      if (serial !== this.speechSerial) { return; }
      engine.setListener({
        onStart: (_requestId: string, _response: textToSpeech.StartResponse): void => {},
        onComplete: (requestId: string, response: textToSpeech.CompleteResponse): void => {
          if (response.type === 1) { this.reply(requestId, true, true); this.activeSpeech = ''; hilog.info(0x0000, 'Zhixu', 'Speech playback completed'); }
        },
        onStop: (requestId: string, _response: textToSpeech.StopResponse): void => { this.reply(requestId, true, false); },
        onError: (requestId: string, _code: number, _message: string): void => { this.reply(requestId, false, '系统语音暂不可用'); },
        onData: (_requestId: string, _audio: ArrayBuffer, _response: textToSpeech.SynthesisResponse): void => {}
      });
      engine.speak(text.slice(0, 9000), { requestId: id, extraParams: { speed: Math.max(0.5, Math.min(1.5, rate)) } });
    } catch (_) { this.activeSpeech = ''; this.reply(id, false, '系统对应语音尚未就绪，正在尝试内置英语'); }
  }

  exportBackup(text: string, name: string): void {
    if (text.length > MAX_BACKUP_BYTES) { this.message('备份文件过大，未导出。'); return; }
    const options = new picker.DocumentSaveOptions();
    options.newFileNames = [name.replace(/[\\/]/g, '_')];
    const documentPicker = new picker.DocumentViewPicker(this.context);
    documentPicker.save(options).then((uris: Array<string>) => {
      if (uris.length === 0) { return; }
      let file: fs.File | undefined;
      try {
        file = fs.openSync(uris[0], fs.OpenMode.READ_WRITE | fs.OpenMode.TRUNC);
        fs.writeSync(file.fd, text);
        fs.closeSync(file);
        file = undefined;
        this.message('学习进度已导出，请妥善保存。');
      } catch (_) {
        if (file !== undefined) { try { fs.closeSync(file); } catch (_) {} }
        this.message('导出失败，请重新选择保存位置。');
      }
    }).catch(() => { this.message('未完成导出，可重新选择保存位置。'); });
  }

  importBackup(): void {
    const options = new picker.DocumentSelectOptions();
    options.maxSelectNumber = 1;
    options.fileSuffixFilters = ['知序备份|.json'];
    const documentPicker = new picker.DocumentViewPicker(this.context);
    documentPicker.select(options).then((uris: Array<string>) => {
      if (uris.length === 0) { return; }
      let file: fs.File | undefined;
      try {
        file = fs.openSync(uris[0], fs.OpenMode.READ_ONLY);
        const size = fs.statSync(file.fd).size;
        if (size > MAX_BACKUP_BYTES) { throw new Error('Backup too large'); }
        const buffer = new ArrayBuffer(size);
        let count = 0;
        while (count < size) {
          const chunk = new ArrayBuffer(size - count);
          const read = fs.readSync(file.fd, chunk);
          if (read <= 0) { throw new Error('Incomplete backup'); }
          new Uint8Array(buffer).set(new Uint8Array(chunk, 0, read), count);
          count += read;
        }
        fs.closeSync(file);
        file = undefined;
        const text = util.TextDecoder.create('utf-8').decodeToString(new Uint8Array(buffer));
        if (count !== size) { throw new Error('Incomplete backup'); }
        this.controller.runJavaScript('window.ZhixuApp && window.ZhixuApp.receiveBackup(' + JSON.stringify(text) + ');').catch(() => {
          this.message('页面尚未就绪，请稍后重试。');
        });
      } catch (_) {
        if (file !== undefined) { try { fs.closeSync(file); } catch (_) {} }
        this.message('无法读取备份，请选择知序导出的 JSON 文件。');
      }
    }).catch(() => { this.message('未完成导入，可重新选择备份文件。'); });
  }
}

@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();
  private bridge?: StudyBridge;

  aboutToAppear(): void {
    webview.WebviewController.setWebDebuggingAccess(true);
    this.bridge = new StudyBridge(this.getUIContext().getHostContext() as common.UIAbilityContext, this.controller);
  }

  aboutToDisappear(): void {
    this.controller.runJavaScript('window.ZhixuApp && window.ZhixuApp.save();').catch(() => {});
  }

  onBackPress(): boolean {
    this.controller.runJavaScript('window.ZhixuApp ? window.ZhixuApp.back() : false').then((result: string) => {
      if (result === 'false') {
        (this.getUIContext().getHostContext() as common.UIAbilityContext).terminateSelf().catch(() => {});
      }
    }).catch(() => {});
    return true;
  }

  build() {
    Column() {
      Web({src: $rawfile('index.html'), controller: this.controller})
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .fileAccess(false)
        .javaScriptProxy({
          object: this.bridge,
          name: 'ZhixuNative',
          methodList: ['getItem', 'setItem'],
          asyncMethodList: ['exportBackup', 'importBackup', 'selectFile', 'selectPhoto', 'recognizeImage', 'speak', 'stopSpeech'],
          controller: this.controller
        })
        .onLoadIntercept((event) => {
          if (event === undefined) { return true; }
          const url = event.data.getRequestUrl();
          return !(url.startsWith('resource://') || url.startsWith('resource:/') || url.startsWith('file:///data/storage/') || url.startsWith('#'));
        })
        .width('100%')
        .height('100%')
    }
    .backgroundColor('#F7F8FA')
    .width('100%')
    .height('100%')
  }
}

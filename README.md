# Cramizi

Cramizi（Cram + mizi）是 Sgnimizi 的期末复习工具，提供 C语言、人工智能、心理、思法题库，以及词汇背诵、词表导入、听写和本地照片识别。

## 使用

下载根目录 `index.html`，用 Edge、Chrome 或手机系统浏览器打开。题库、界面、识别模型和英语合成都内嵌在文件中，不需要相邻文件夹或后端。也可以通过 GitHub Pages 发布同一份网页。

- C语言377题、人工智能510题、心理1592题、思法1450题，以及对应知识点、错题、收藏笔记和续练。
- 4,976条初始词汇；支持自己导入 CSV、TSV、TXT、JSON、Excel 和 Word 词表。
- 听写支持全中文或全英文、间隔、重复、暂停、完成后对答案。
- 图片在设备本地识别；手写或模糊内容需要人工校对。中文播报依赖设备可用语音。
- 进度保存在当前设备，不自动跨设备同步。更换地址或设备前请导出备份。

## 开发

直接使用 HTML 不需要开发依赖。修改页面源码后，用 Python 3 标准库重新构建：

```sh
python tools/build_single.py
```

构建只使用本仓库中的整理题库、源码和第三方资源，生成根目录 `index.html`。原始PDF、Word课程材料、个人签名和本机安装包不在仓库中。

运行测试：

```sh
npm install
npx playwright install chromium
npm test
npm run test:features
```

已有 Edge 时可设置 `PLAYWRIGHT_CHANNEL=msedge`。测试采用隔离浏览器；音频和OCR专项测试不等于全部手机真机功能验收。

## HarmonyOS App

`harmonyos/` 是 ArkTS / ArkWeb 工程。使用 DevEco Studio 打开后，配置你自己的 SDK、开发者账号、应用身份与签名。原生源码对应本地2.0.3工程基线；先运行 `python tools/build_single.py` 和 `python tools/sync_harmony.py` 生成App内嵌资源。源码中旧的 `zhixu` 标识用于兼容既有存储。

仓库不含设备专用的调试安装包；这类包有设备登记和签名限制，不能当作面向所有人的通用安装包。详见 [App说明](harmonyos/README.md)。

## 授权

**Sgnimizi原创源码采用 [MIT](LICENSE)，Copyright (c) 2026 Sgnimizi。** 第三方内容继续使用原许可证，不能改写成MIT：

| 内容 | 许可 |
| --- | --- |
| 原创页面、学习逻辑与原生桥接代码 | MIT |
| Qwerty Learner来源的四六级词库 | GPL-3.0，保留来源与可编辑数据 |
| meSpeak / eSpeak 英语合成 | GPL-3.0，保留对应源码包 |
| Tesseract.js、核心及识别模型 | 见保留的Apache-2.0许可 |
| JSZip | 保留其MIT许可选项及原声明 |

完整 `index.html` 内嵌了GPL组件，因此本仓库按GPL-3.0条件发行这份完整组合网页，并同时提供对应源码、词库数据、构建脚本和第三方许可。原创源码独立复用时仍可按MIT使用。MIT不会授予维护者无权授予的第三方权利。

完整声明见 [第三方许可](THIRD_PARTY_NOTICES.txt) 和 [来源说明](docs/SOURCES.md)。上游GPL组件的任何修改均应保留源码与相应声明。Logo的商标权不因代码许可证自动授予。

## 项目关系

- `Sgnimizi/-Cramizi-`：多课程与词汇学习工具，本仓库。
- `Sgnimizi/Cramizi-Computer-Quiz`：两份计算机真题合并的独立460题网页。

两个项目使用各自的代码目录和学习记录。


## 2.0.4 新增心理与思法

- 心理：1592题（962单选、237多选、393判断）。
- 思法：1450题（635单选、337多选、478判断）。
- 复用原有课程练习、错题、收藏、笔记、暂停续练和备份；新课程记录独立保存，旧C语言、AI、词汇记录保持兼容。
- 两份原始资料为扫描PDF，题干和选项保留原文裁图，参考答案单独隐藏，提交后展开。OCR文字用于搜索，可能有错字；原卷答案不代表经过学术审定。源文件定位保留到PDF页。
- 每50题分一组；多选可以组合选择、取消选择并提交判分。
- 8组“知识点”内容是明确标注的学习方法提示与关联练习，不冒充原卷逐题详细解析。
- 本次不包含“形势与政策”模块。当前原生工程版本2.0.4。

构建完整网页只需已提交的JSON题库及资源，无需重新OCR。重新解析扫描PDF的可选脚本 `tools/build_scanned_subjects.py` 依赖Pillow和本地Windows OCR中间数据；这些扫描中间数据不在公共仓库中。

专项验证：`node tools/test_subjects.cjs`。请在正式更新前导出个人进度备份。

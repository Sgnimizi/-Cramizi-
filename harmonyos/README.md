# Cramizi HarmonyOS 工程

Stage模型，ArkTS界面与ArkWeb本地网页。目标为phone/tablet，配置中的target API为26；具体SDK与可兼容设备以DevEco实际检查为准。

## 构建与安装

1. 用DevEco Studio打开本目录，安装工程要求的官方SDK。
2. 在自己的开发者账号下配置应用与签名，调试安装时登记自己的设备。仓库的 `signingConfigs` 为空。
3. 使用IDE同步、构建并在已授权的设备上运行。

`AppScope/app.json5`记录原工程2.0.3版本。`com.zhixu.study`与旧存储键是原工程标识；独立分发时应使用你自己登记的应用身份，并自行验证数据迁移。

原生桥提供沙箱存储、文件选择、照片/OCR、语音与备份。网页版本通过浏览器测试，不等同于这份候选工程已重新通过DevEco编译或新设备验收。本次开源整理未连接手机、未刷写、未重新签名。

`entry/src/main/resources/rawfile/`是自动生成目录，不重复提交到Git。首次打开工程前，在仓库根目录依次运行 `python tools/build_single.py` 和 `python tools/sync_harmony.py` 生成完整内嵌网页与资源，然后用DevEco重新编译并验证。请不要上传你的签名、证书、口令或设备专用调试HAP。

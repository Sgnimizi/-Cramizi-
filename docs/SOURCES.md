# 来源与许可范围

- C语言、人工智能课程资料由维护者提供；仓库包含整理后的题库和解析，不发布原始课程文档。来源名称与题库定位保留在JSON中，版权仍归对应权利人。
- 四六级词条来源：Qwerty Learner，https://github.com/RealKai42/qwerty-learner ，保留GPL-3.0许可和原始词条JSON。
- 初始大学英语体验词书共24条来自本机词帆体验词书记录，非指定教材；不宣称是Cramizi原创教材。公开请求包括现有词汇模块；这些条目的原有来源声明保留，不将其标成维护者原创词条或重新声称为MIT。
- meSpeak / eSpeak：https://www.masswerk.at/mespeak/ ，GPL-3.0；完整源码包位于 `app/vocab/vendor/mespeak/mespeak-2.0.7-source.zip`。
- OCR与模型、JSZip许可详见根目录 `THIRD_PARTY_NOTICES.txt`；原版权声明保留在资源内。
- 原创源码MIT与完整组合网页GPL的范围见README。源代码对第三方软件的兼容使用不改变其许可证。

原有设备签名HAP、开发者凭证、原始PDF/Word材料、个人学习备份、设备标识与本机日志均不发布。

构建时对meSpeak的网页装载器作了嵌入适配：通过Blob地址载入已内嵌的核心脚本，兼容data/blob语音文件路径；具体替换代码完整位于 `tools/build_single.py`。原始meSpeak源码包与GPL条款保留，其他第三方文件未因MIT声明而改许可。


### 心理与思法扫描题库（2026-12-17）

维护者提供《心理2026六月复习资料.pdf》《思法2026六月复习资料.pdf》，原图带“黄皮电耗子题库”与“NJFU马院”来源标识；本项目保留原题图中的标识和来源，不将其标作原创题库，也不以MIT重授第三方题目权利。原始PDF及封面推广信息不上传。题库发布范围依据维护者此次要求；来源权利人如需沟通，请通过仓库Issues联系维护者。

`data/psych-bank.json`、`data/ethics-bank.json`包括原图裁片、原卷参考答案与用于搜索的本地OCR文字。答案行和题干图分开，作答前只展示题干图。心理健康相关题仅作课程复习，不能用于诊断或替代专业帮助；思法题保留资料的时间背景，未做现行法规或时事事实审定。

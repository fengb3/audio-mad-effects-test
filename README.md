# 拍切 · 音 MAD 动效台测试

[单文件 HTML](dist/拍切.html) · [离线包](dist/拍切.zip) · [操作手册](使用说明.md) · [验收记录](验收.md)

Windows 桌面 Chrome 直接打开。开发环境先 npm ci，再 npm run build 和 npm test。build.cjs 使用 esbuild 内联 Paper.js、Mediabunny 和应用脚本，fflate 生成离线包。验证脚本从 dist 取产物，在临时目录断网测试。当前交付物以 dist 为准。根目录 offline.zip 和测试结果.md 归属首轮。

工程和库使用拍切自身格式。AE 合成请从 AE 动画 JSON 或单轨 AE 进入。路径字典和变化帧在 ae.js 生成。jsx-check.cjs 只模拟部分宿主 API。

# @quirekit/whiteboard-editor

[English](./README.md) | 简体中文

QuireKit 自研无限白板，可独立使用或接入文档编辑弹窗。Vue 和 React 共享场景、交互、绘制与图片导出。

[白板框架](https://docs.quirekit.com/whiteboard) · [Vue 和 React 接入](https://docs.quirekit.com/whiteboard/components) · [保存与重开](https://docs.quirekit.com/whiteboard/save) · [插件目录](https://docs.quirekit.com/whiteboard/plugins) · [开发插件](https://docs.quirekit.com/whiteboard/extensions)

## 安装

```bash
npm install @quirekit/whiteboard @quirekit/whiteboard-editor @quirekit/unocss-preset
```

## 使用方式

先引入 `@quirekit/unocss-preset/quirekit.css` 和 `@quirekit/whiteboard-editor/styles.css`。

用 `openWhiteboardDialog()` 打开编辑弹窗，传入当前数据，并将确认后的结果写回应用。 Vue 组件 `WhiteboardEditor` 从 `@quirekit/whiteboard-editor/vue` 导入。

也可通过 `createWhiteboardWorkspace({ container, document })` 单独挂载。返回的实例可用 `setTool("note")` 切换到便签，用 `snapshot()` 获取同一份场景及 PNG，卸载时调用 `destroy()`。

用画笔自由绘制，按住空格平移，触控板双指滑动平移、捏合缩放。双击便签或图形编辑文字。箭头两端分别拖到图形上，移动图形时连线会跟随。按 `?` 查看常用快捷键。

## 默认有哪些工具

14 种笔刷、多页管理和两种橡皮均按 MIT 提供。省略 `extensions` 时，编辑器与静态预览使用全部笔刷。显式传入 `[StarterKit]` 可只保留五种基础笔刷。

要同时加入评论、投票、协作与格式转换，可以把下面的预设传给 JavaScript 工作区、Vue 或 React。跨设备协作需要提供连接到自有中继的传输实现。

```ts
import { whiteboardExtensions } from "@quirekit/whiteboard-editor/extensions";

const options = { extensions: whiteboardExtensions };
```

缺少插件时，文件仍保留原始笔迹采样、擦除蒙版、页面和讨论记录。笔迹有轮廓就按轮廓显示，纹理会简化。装回对应笔刷后重开文件，可以恢复完整效果。

## 使用时注意

- 在底部滚动缩略图切换页面，点页码打开总览。可搜索页名或页内文字。页面选项可重命名、复制、调整顺序、删除或导出本页。按 K 使用激光笔，按 E 拖动橡皮，松手删除淡出的图形，按 Esc 取消。
- 未命名单页下载为 `.excalidraw`。多页或命名单页下载为 `.qboard`。保存和分享可编辑白板会包含全部页面，嵌入文档时显示首页预览。导出 PNG 只包含当前页。分享前可单独导出这一页。
- Vue 与 React 的独立 `WhiteboardEditor` 传入 `ai` 可打开助手。请安装 `@quirekit/ai-runtime` 和 `@quirekit/ai-chat`，同时引入 `@quirekit/ai-chat/styles.css`。在助手里连接模型后可用文字描述想画的图形和连线。
- 支持导入和导出白板模型接受的 .excalidraw v2 文件。请另存完整白板原稿。其他编辑器可能忽略像素橡皮擦的擦除效果，重新保存时还可能丢失评论。旧图的手绘纹理、字体、复杂连线和图片裁剪可能显示不同。只有使用 Excalidraw 的编辑界面时才需另装 `@quirekit/whiteboard-excalidraw`。

- 从“素材库”把内置或自己创建的素材拖到画布上，松手时整组对准指针。触屏可长按后拖动，上下滑动浏览。点击或用键盘确认会插入到视口中央。搜索“胶带”可找到带胶带的便签和单独的胶带。
- 个人素材保存在当前站点的浏览器存储中，同一站点的白板共享。可导入和导出 `.excalidrawlib`，素材不含图片和网页。导入单个文件最多 4 MiB，最多保存 200 项，每项最多 500 个图形。
- 工具栏中的“嵌入网页”可保存 HTTP(S) 地址。编辑时点击卡片中央，再选择“加载网页”才会打开 HTTPS 预览。只读状态和图片预览保持静态。部分网站不允许嵌入。
- `embedOrigins` 接受精确来源列表，例如 `["https://docs.example.org"]`。省略时允许用户主动加载任意 HTTPS 来源，传入 `[]` 时仅显示链接。可编辑源包含完整网址，请勿写入凭证或访问密钥。旧版读取器需升级后才能打开含网页卡片的白板。
- 确认保存后再替换文档中的内容；取消编辑时保留原内容。保存位置和媒体上传由应用提供。

## 相关说明

- [数据格式与处理](../whiteboard/README.zh-CN.md)

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。

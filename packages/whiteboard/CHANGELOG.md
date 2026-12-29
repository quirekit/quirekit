# @quirekit/whiteboard

## 0.5.0

### Patch Changes

- Organize whiteboards into searchable pages in Vue and React, reuse editable layouts and stickers, point with a fading laser and preview erasures. Opt into AI suggestions for the current page. Save the whole board as .qboard or export a single .excalidraw scene or PNG. Existing single-page scenes keep their format. The legacy adapter refuses page collections to prevent losing other pages.

  Vue 和 React 灵感白板支持多页、搜索、可编辑模板和贴纸，新增渐隐激光笔、橡皮擦除预览和可选的当前页 AI 助手。可用 .qboard 保存整本，或单独导出一页 .excalidraw 和 PNG。原单页场景继续沿用原格式，旧版适配器拒绝打开页集以免丢失其他页。

- Vue and React now use QuireKit’s native infinite whiteboard for drawing, sticky notes, connected shapes, local assets, web cards and PNG previews. Existing whiteboard documents and supported .excalidraw scenes remain editable. The previous Excalidraw adapter remains available separately.

  Vue 和 React 默认使用 QuireKit 自研无限白板，支持手绘、便签、图形连线、本机素材、网页卡片和 PNG 预览。已有白板文档和受支持的 .excalidraw 场景仍可继续编辑，原 Excalidraw 适配器保留独立入口。

- Add seven brushes, pen-only writing, pressure and tilt controls, stabilization, hold-to-straighten, favorite pens and a partial eraser. Open and export editable PNG and SVG drawings, import sticky notes and embedded SVG images, use local drawing fonts, and edit additional Mermaid diagrams and multi-series charts. The standalone board supports encrypted editing and viewing invitations and offline use.

  新增七种笔刷、仅用笔书写、压感与倾斜调节、防抖、长按拉直、常用笔和局部擦除。支持导入导出可编辑 PNG 和 SVG、读取便签与内嵌 SVG、使用本地绘图字体，以及编辑更多 Mermaid 图表和多系列数据图。独立白板支持加密编辑邀请、只读分享与离线使用。

- Whiteboards now include local help, a searchable library with reusable shapes and personal collections, and website cards. Save and restore cards without opening the site. Interactive previews require a user action and respect the host’s allowed origins. Older readers need an update to open editable boards containing web cards.

  白板新增本地帮助、可搜索的内置与个人素材库，以及能保存和恢复的网页卡片。网页预览需主动加载，并遵循宿主允许的来源。旧版读取器需升级后才能打开含网页卡片的可编辑白板。

- Keep two-finger scrolling separate from zoom across floating controls. Select individual strokes inside frames, edit connector bends and ends, organize reusable groups, and choose sticky-note and web preview styles in Vue and React. The assistant now shows loading feedback immediately, reads the selected objects, lists supported operations, and automatically renders just the selection for visual requests, or the current page when nothing is selected. Applying edits still needs confirmation. Whiteboards, mind map relationships and text warping now share Bézier geometry.

  双指滚动经过悬浮工具栏时继续平移，捏合才缩放。Vue 和 React 白板支持在分区内框选线条、拖动连线端点和弯曲位置、分组整理收藏，以及切换便签和网页预览样式。AI 助手打开时立即显示加载状态，可读取选中的对象、列出支持的操作，模型看图时自动提供发送消息时的选区，仅在未选中对象时提供本页。应用修改仍需确认。白板、导图关系线和艺术字共用贝塞尔几何计算。

## 0.4.0

### Patch Changes

- Text diagram and whiteboard hosts may accept a save asynchronously: `commit` can return a promise, and the dialogs keep the draft open until the host has decided.

  文本绘图与白板的宿主可以异步接受保存：`commit` 可返回 Promise，对话框会保留草稿，直到宿主给出结果。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2

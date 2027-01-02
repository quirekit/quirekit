# @quirekit/whiteboard

## 0.5.4

### Patch Changes

- Open a multi-page PDF on a whiteboard, edit and save ink separately in a .qboard file, and export an annotated PDF copy that keeps the original text. Note references can return to the marked page and check the linked strokes.

  白板支持打开多页 PDF，在 .qboard 中分层保存原件与可编辑笔迹，导出保留原文的批注 PDF 副本。笔记可按引用返回原页，并核对关联笔迹。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Arrange selected whiteboard nodes from left to right or top to bottom using their existing connections. Programmatic edits and AI commands keep labels, note decorations and arrows editable, and reject updates that would change locked objects.

  程序和 AI 可以沿现有连线从左到右或从上到下整理指定白板节点。排版后文字、便签装饰和箭头仍可编辑，涉及修改锁定对象的请求会被拒绝。

- Store large whiteboards by page with a portable .qbook format, migrate existing scenes, and recover saved or draft revisions. Browser hosts can open an account-scoped IndexedDB library that reuses untouched pages and images.

  白板支持按页存储和 .qbook 跨端交换，能迁移已有白板并恢复草稿或上一版。浏览器宿主可按账号打开 IndexedDB 文件库，保存时复用未修改的页面和图片。

- Search saved boards offline by file name, on-page text and linked notes. Enable automatic handwriting recognition per file, review and correct matches, and jump back to the original strokes. Incomplete or overlapping stroke references leave the page available for retry. Pause recognition or clear its local index at any time.

  本机文件现在支持离线搜索文件名、页内文字和关联笔记。可以为单份白板开启手迹自动识别，查看和校正搜索结果，直接跳回原笔迹，随时暂停识别或清除本机手迹索引。识别结果缺笔或重复引用时可以重试。

- Inspect whiteboard flow paths, conditions, groups and changes without a window. Keep labeled branches editable when updating a diagram.

  无窗口检查白板流程路径、分支条件、分组与变化。更新流程图时保留可编辑的条件标签。

- Plan incremental flowchart updates from stable step keys. A refresh preserves manual layout and reports conflicting edits before applying a diagram patch.

  按稳定的步骤编号增量更新流程图，保留手动排版，在应用图形变更前提示编辑冲突。

- Open Page options and choose Replay strokes to review new handwriting, scrub through a page or change speed. Older strokes stay visible. Saving preserves stroke timing. Local drafts also work on LAN pages without Web Crypto digest support, and oversize edits leave the previous page intact.

  在「页面选项」中选择「笔迹回放」，可以暂停、拖动进度或变速。新笔迹随文件保留书写时间，旧笔迹照常显示。局域网页面缺少浏览器摘要接口时也能在本机备份。修改超出白板容量时，保留上一次可保存的内容。

- Prepare searchable passages from saved pages, verify original stroke revisions and apply corrections locally. Browser libraries keep the private index and per-book consent separate from exported drawings.

  支持从已保存的白板页提取可检索片段、核对原笔迹版本并在本机校正转写。浏览器按文件单独保存索引和授权，导出原稿不会携带这些数据。

- Project bound whiteboard paths in step order. Review headings, notes, and manually connected steps separately before generating a document.

  按箭头顺序读取白板流程。生成说明前可分别核对独立标题、便签和手工接入的步骤与连线。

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

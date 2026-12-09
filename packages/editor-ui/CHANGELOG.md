# @quirekit/editor-ui

## 0.3.3

### Patch Changes

- Allow search hosts to label result locations and reflect their query and replacement capabilities in the shared panel.

  共享查找面板支持显示结果所在页或章节，并按编辑器的查找和替换能力呈现操作。

- Share the signature and seal library heading, certificate binding controls, and pending placement list across editors.

  编辑器共用签名与印章库标题、证书绑定控件及待签章位列表。

- Share signature and seal placement controls across editors. Keep creation above the library and signing actions visible while the PDF and OFD workspaces scroll. In Classic, choose an appearance before placing it, or drag it directly to the document.

  统一各编辑器的签名与印章放置控件，将制作入口置于图样库顶部。PDF 和 OFD 的签署按钮随面板固定显示，长列表独立滚动。Classic 点选图样后可明确确认放置，也可直接拖入文档。

- Add a signature review list with a document overview, keyboard-accessible signature navigation and expandable evidence shared by the PDF and OFD editors.

  新增 PDF 与 OFD 编辑器共用的签名审阅列表，提供文档总览、可用键盘操作的签名定位和可展开的验签详情。

- Keep expanded signature cards at their full height and allow the shared signature list to scroll within the sidebar.

  签名卡片展开后按完整内容排布，并可在共享签名列表内滚动查看。

## 0.3.2

## 0.3.1

## 0.3.0

### Patch Changes

- Publish the compiled OFD workspace, add live Simplified Chinese and English switching to OFD and PPTX, and verify the dedicated PPTX commercial entitlement. Include the workbook packages that the Sheets editor needs to install from npm.

  发布 OFD 工作台编译包，支持 OFD 和 PPTX 在简体中文与英文之间即时切换，并校验独立的 PPTX 商业授权。将 Excel 表格编辑器在 npm 安装所需的工作簿依赖纳入公开发布范围。

- Add editable worksheet lines and connectors with directional end markers, drag handles and native XLSX round-tripping. Their appearance and position also carry through image and PDF output, collaboration, undo and AI review.

  支持在工作表内插入、编辑和保存带端点标记的直线、肘形和曲线连接符。端点与折弯手柄可拖动，绘图支持图片和 PDF 输出、协作同步、撤销及 AI 审阅。

## 0.2.1

## 0.2.0

### Patch Changes

- `EditorUIObjectSelection` draws the selection every editor shares: a frame in the theme colour, round white handles ringed in it and a rotate button above the frame, reporting presses so the host keeps the gesture. `EditorUIObjectFrame` now draws its frame with it.

  新增 `EditorUIObjectSelection`，统一各编辑器的对象选中样式：主题色边框、主题色描边的白色圆形手柄，以及框上方的旋转按钮；组件只上报按下，手势仍由宿主处理。`EditorUIObjectFrame` 改用它绘制选框。

- `EditorUIShapeGallery` emits `highlight` with the shape under the pointer or the keyboard highlight, and `null` once neither rests on a shape or the gallery closes, so hosts can preview a shape before it is chosen.

  `EditorUIShapeGallery` 新增 `highlight` 事件：报告鼠标悬停或键盘高亮的形状，指针与焦点离开形状或形状库关闭时报告 `null`，宿主可据此在选定前预览形状。

## 0.1.0

### Patch Changes

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- The Classic find and replace panel again carries its `qk-classic-search*` class names and `qk-classic-search-result-*` row ids beside the shared ones, through the new optional `legacyClassPrefix` of `EditorUISearchPanel`. Block insert search results without an icon show an empty slot again instead of the paragraph icon.

  Classic 查找替换面板重新带上 `qk-classic-search*` 类名和 `qk-classic-search-result-*` 行 ID（与公共类名并存），由 `EditorUISearchPanel` 新增的可选项 `legacyClassPrefix` 提供。块插入搜索中没有图标的条目恢复为空图标位，不再显示正文图标。

- Add `EditorLinkForm`, a framework-neutral link form (display text, link or bookmark target, address validation message) with the same layout and wording as the Classic link dialog, for editors that do not use ProseMirror.

  新增 `EditorLinkForm`：与 Classic 链接对话框布局和文案一致的中性链接表单（显示文本、链接或书签目标、地址校验提示），供不使用 ProseMirror 的编辑器复用。

- Share popover sizing between Classic and the OFD editor. `EditorListPresetGallery` gains a `width` option (`compact` by default, `wide` for document toolbars) and the underline gallery ships the `qk-editor-underline-popup` surface width, replacing Classic-only rules. Word's highlighter palette moves to `@quirekit/renderer/text-decoration` and is re-exported unchanged by `@quirekit/extension-text-style`; the OFD editor exposes it as `ofdHighlightPaletteRows`.

  Classic 与 OFD 编辑器共用弹层尺寸。`EditorListPresetGallery` 新增 `width` 选项（默认 `compact`，文档工具栏用 `wide`），下划线图库提供 `qk-editor-underline-popup` 弹层宽度，取代仅 Classic 使用的样式规则。Word 荧光笔调色板移入 `@quirekit/renderer/text-decoration`，`@quirekit/extension-text-style` 原样再导出；OFD 编辑器以 `ofdHighlightPaletteRows` 提供。

- `@quirekit/editor-ui/block-rail` adds `placeEditorUIBlockRail`, the framework-neutral rule that places a block rail: a fixed gap left of the content, centred on a text block's first line, or aligned with the top of other blocks.

  `@quirekit/editor-ui/block-rail` 新增与框架无关的 `placeEditorUIBlockRail`，统一块操作条的位置规则：贴在内容左侧并保持固定间距；文字块对齐首行中心，其他块对齐块顶。

- `EditorUIBlockRail` accepts a `warning` text: the rail then shows a warning mark before the handle whose tooltip explains the problem with the hovered block.

  `EditorUIBlockRail` 新增 `warning` 文字：设置后，操作条在把手前显示警示标记，悬停时说明当前块的问题。

- Share the block rail between editors: `@quirekit/editor-ui/vue/block-rail` now provides the plus and handle rail, the drag preview, the block type grid, the move and clipboard menu group and the searchable insert panel, and Classic uses them without visible changes.

  块操作条改为编辑器共用：`@quirekit/editor-ui/vue/block-rail` 提供加号与手柄、拖动浮签、块类型网格、移动与剪贴板菜单分组和可搜索的插入面板，Classic 改用这些组件，外观不变。

- New `@quirekit/editor-ui/vue/context-card`: `EditorUIContextCard` and `EditorUIContextCardAction`, a compact card placed under a target in the text, such as a link at the caret, with a leading summary, toolbar actions and an optional feedback body. It places itself under the target's last line from geometry the host reads on demand, follows scrolling and resizing, hides while the target is out of view, and closes on Esc or a press outside it and its editor. `placeEditorUIContextCard` exposes the placement rule.

  新增 `@quirekit/editor-ui/vue/context-card`：`EditorUIContextCard` 与 `EditorUIContextCardAction`，用于在文字中的目标（例如光标所在的链接）下方显示的紧凑卡片，包含前置摘要、工具栏操作和可选的反馈区。它按宿主随时提供的几何位置放在目标最后一行下方，跟随滚动和尺寸变化，目标不在可视区域时隐藏，按 Esc 或在卡片与其编辑区之外按下时关闭。`placeEditorUIContextCard` 提供其中的摆放规则。

- `EditorUIObjectFrame` keeps the aspect ratio when `lockAspectRatio` is omitted, as documented; Shift still inverts it during a drag.

  `EditorUIObjectFrame` 在省略 `lockAspectRatio` 时按文档默认锁定纵横比；拖动时按住 Shift 仍可临时反转。

- `EditorUIBlockRail` accepts `insertButton` to hide the insert button beside an empty paragraph's handle; it stays shown by default.

  `EditorUIBlockRail` 新增可选项 `insertButton`，可隐藏空段落手柄旁的插入按钮；默认仍显示。

- The shared ruler now draws its own marker icons when the host registers none, rounds margins and precise drags to a configurable resolution for hosts that measure in millimetres, and exposes `cancel()` so a host can claim Escape before its text input does.

  共用标尺在宿主未注册图标时使用自带的标记图标；页边距与精确拖动可按可配置的精度取整，便于以毫米为单位的宿主使用；新增 `cancel()`，宿主可在文字输入之前用 Escape 取消拖动。

- Share the horizontal ruler between editors: `@quirekit/editor-ui/ruler` provides the scale, margin shades and handles, paragraph indentation markers, tooltip, drag guide and captured previews in any page unit, and the Classic Word ruler now uses it with unchanged behavior and appearance.

  横向标尺改为编辑器共用：`@quirekit/editor-ui/ruler` 以任意页面单位提供刻度、页边阴影与拖动柄、段落缩进标记、提示、拖动参考线和捕获式预览，Classic 的 Word 标尺改用它，行为与外观不变。

- Add `EditorUISearchPanel` (`@quirekit/editor-ui/vue/search`), the find and replace panel body extracted from Classic: mode switch, query and replacement inputs, match options, status with previous/next, replace actions and a virtualized results list. It has no editor dependency; hosts supply drafts, status and lazily read result rows. `resolveEditorUISearchShortcut` maps the platform find, replace and next/previous shortcuts. Classic and the OFD editor now share both.

  新增 `EditorUISearchPanel`（`@quirekit/editor-ui/vue/search`），即从 Classic 抽出的查找替换面板：模式切换、查找与替换输入、匹配选项、状态与上一个/下一个、替换按钮和虚拟化结果列表。组件不依赖编辑器内核，草稿、状态和结果行由宿主提供并按需读取。`resolveEditorUISearchShortcut` 按平台映射查找、替换与上一个/下一个快捷键。Classic 与 OFD 编辑器共用两者。

- The bullet and numbering galleries are 280 px wide again in Classic, as published; the `width` option added to `EditorListPresetGallery` is removed.

  Classic 的项目符号与编号图库恢复为已发布版本的 280 px 宽；`EditorListPresetGallery` 新增的 `width` 选项已移除。

- Add `view.copyBodyBlocks()` and `view.pasteBodyBlocks()` for copying body paragraphs, tables and images and pasting them at a body item in one undo step. The shared block menu now keeps Copy enabled unless the host disables it.

  新增 `view.copyBodyBlocks()` 与 `view.pasteBodyBlocks()`：复制正文段落、表格与图片，并在正文项处粘贴，一步撤销。共用块菜单的「复制」在宿主未禁用时保持可用。

- Keep contextual cards and their child surfaces in the document overlay, retaining target geometry across scrolling and handling late-mounted hosts and workspace resizing. Let block drag previews use an explicit document overlay target.

  上下文卡片及其子浮层统一挂入文档浮层，滚动时复用目标几何，并正确处理宿主延迟挂载和工作区尺寸变化。块拖动预览支持显式指定文档浮层宿主。

- Links can target the top of the document and body headings, as in Classic's link dialog. `#_top` compiles to a standard XYZ jump to the first page (new `goto-page` text action). A heading link reuses the heading's hidden table-of-contents anchor or adds one in the same undo step (`setTextLink({ heading })`, `view.links.headings`). `EditorLinkForm` shows the "Document top/heading" choice when given `headings`.

  链接可以指向文档顶端和正文标题，与 Classic 的链接对话框一致。`#_top` 编译为跳到首页的标准 XYZ 目标（新增文字动作 `goto-page`）。标题链接复用标题的隐藏目录锚点，没有锚点时在同一步撤销中添加（`setTextLink({ heading })`、`view.links.headings`）。`EditorLinkForm` 传入 `headings` 时显示“文档顶端/标题”选项。

- Add bullets, numbering and multilevel lists to OFD text with Classic's presets and keys. Paragraphs keep list membership and levels, list definitions live in a document-level registry, and markers are computed per region and written as standard TextObjects owned by their paragraph but excluded from its text, selection and copy. Enter continues an item, an empty item steps out one level and then leaves the list, Tab and Shift+Tab change levels, Backspace at an item start removes its marker, and Ctrl/Cmd+Shift+7 or 8 toggles numbering or bullets; the `setTextList` command and `setTextFormat({ list })` apply presets, levels, restarts and removal as one undo step. The list preset gallery is also exported from `@quirekit/editor-ui/vue/formatting`.

  为 OFD 文字新增项目符号、编号与多级列表，预设与按键与 Classic 一致。段落保存列表归属与级别，列表定义存于文档级注册表；编号按区域计算并写成标准 TextObject，归属所在段落但不属于其文字、选区与复制内容。Enter 续项，空项先回退一级再退出列表，Tab 与 Shift+Tab 调级，项首 Backspace 取消编号，Ctrl/Cmd+Shift+7 或 8 切换编号或项目符号；`setTextList` 命令与 `setTextFormat({ list })` 以一步撤销应用预设、调级、重新编号与取消。列表预设图库同时从 `@quirekit/editor-ui/vue/formatting` 导出。

- Add native OFD table borders with exact shared-edge ownership, eight range actions, four line styles, point widths and opaque RGB colors. Preserve borders through text growth, row and column edits, merging, undo and save/reopen, with safe text insets and reversible previews even when the structural grid is invisible. Share Classic's border panel and width input batching through editor-ui, and reuse layout stroke and dash helpers without introducing a second rendering model.

  新增原生 OFD 表格边框，提供精确共边、八种范围操作、四种线型、磅值线宽与不透明 RGB 颜色。文字撑高、行列操作、合并、撤销和保存重开均保留边框，内容内缩容纳粗线，网格不可见时仍支持可取消的输入预览。通过 editor-ui 共用 Classic 边框面板与线宽输入合并，并复用 layout 的笔画和虚线规则，不引入第二套绘制模型。

- Rotate shapes freely: `setShapeRotation` turns a shape about its centre by rewriting its path data, so the outline width is unchanged. `EditorUIObjectFrame` gains an optional rotation handle (`rotatable`, with Shift snapping to 15°) and an `objectLabel` for its control names.

  形状支持自由旋转：`setShapeRotation` 通过改写路径数据绕中心旋转，轮廓线宽不变。`EditorUIObjectFrame` 新增可选的旋转手柄（`rotatable`，按住 Shift 以 15° 吸附）和用于控制点名称的 `objectLabel`。

- Share previewed paragraph-style fields and named font-size controls across editor products. Allow table chrome to discover another renderer's physical edges and apply host constraints consistently during resize preview and release. Add atomic full-cell formatting, including empty typing defaults and retained undo/redo selections, and let OFD hosts explicitly own resize controls.

  在编辑器产品间复用带预览的段落样式字段和中文字号控件。表格操作条支持其他绘制后端的真实边界命中，并在拖动预览和松开提交时统一应用宿主尺寸约束。新增整格原子格式修改，覆盖空段落后续输入默认值并保留撤销/重做选区；OFD 宿主可显式接管尺寸交互。

- Reuse the shared SVG surface and bounded font outlines for OFD text, paths, decorations, and selection while preserving native transforms and clipping. Expose isolated outline and formatting entry points, and share searchable document-font fields with Classic. Retain control focus during font updates and restore the text selection when returning from settings after undo/redo. Keep controlled Combobox labels in sync when asynchronous selections update their values and options together.

  OFD 文字、路径、装饰与选区复用公共 SVG 绘制和有界字形轮廓缓存，保留原生变换及裁剪。提供独立的轮廓与格式控件入口，与 Classic 共用可搜索的文档字体字段；字体更新时保留设置控件焦点，撤销重做后关闭设置恢复原文字选区。受控 Combobox 在异步选择同时更新值和选项后保持正确标签。

- Body paragraphs take tab characters and tab stops: left, centre, right and decimal stops with dot, middle-dot, hyphen and underscore leaders, a default interval of 0.75 cm after the last stop and an implicit stop at a hanging indent. Stops are added, moved and removed on the ruler or set in a Tab stops dialog, and pasted or replaced text keeps its tabs. In the saved OFD each tab only moves the following text, which starts a new TextCode, and leaders are drawn as lines. The shared ruler gains tab stop markers, default ticks and a kind selector.

  正文段落支持制表符与制表位：左对齐、居中、右对齐和小数点对齐四种制表位，点线、中点、短横线、下划线四种前导符；最后一个制表位之后按 0.75 厘米的默认间距对齐，悬挂缩进处有隐含制表位。可以在标尺上添加、拖动、拖出删除制表位，也可以在“制表位”对话框中设置；粘贴和替换的文字保留制表符。保存的 OFD 中，制表符只决定后面文字的位置（另起一个 TextCode），前导符画成线条。共享标尺增加了制表位标记、默认制表位刻度和类型切换按钮。

- Expose the shared table UI through a focused Vue entry. OFD tables inherit the insertion font size, support configurable cell padding and atomic consecutive track deletion, and provide row, column and rectangular cell selection with retained pointer geometry. The demo reuses Classic table rails and inspector controls for compact table insertion and immediate paragraph formatting.

  通过独立 Vue 入口公开共享表格控件。OFD 表格继承插入字号，支持可配置内边距、连续行列原子删除，以及基于保留几何的行列与矩形单元格选择。演示页复用 Classic 表格操作条和属性控件，提供紧凑新表及即时段落格式设置。

- Support splitting one OFD table cell into explicit row and column counts, preserving rich text, neighboring cells, border intent and undo history. Reuse a shared Classic/OFD split panel with captured-target checks. Output remains standard OFD text and path objects with optional editing relationships in standard CustomTags.

  支持将一个 OFD 表格单元格按指定行列数拆分，保留富文本、相邻单元格、边框设置与撤销历史。Classic 与 OFD 共用拆分面板，并检查弹窗捕获的确切目标。输出仍为标准 OFD 文字和路径对象，额外编辑关系通过标准 CustomTags 保存。

- Add native OFD grid and three-line table styles with conditional-region options, explicit border overrides, preserve-or-clear formatting, selection retention, undo and save/reopen. Share the table style gallery and SVG thumbnail components with Classic while keeping format-specific models and commands separate.

  新增原生 OFD 网格型与三线表样式，支持条件区域选项、显式边框覆盖、保留或清除格式、选区保持、撤销及保存重开。与 Classic 共用表格样式图库和 SVG 缩略图组件，格式模型与命令仍由各自内核拥有。

- Add atomic OFD row and column reordering with stable cell identities, content, dimensions, selection, undo and native OFD round trips. Reuse the shared Classic table drag controls with guide-only tracking and stale-gesture protection. Reject moves that split merged cells or lose conflicting direct border settings, and prevent unselected handles or Shift clicks from starting a reorder.

  新增 OFD 行列原子重排，保留单元格身份、内容、尺寸、选区、撤销及原生 OFD 保存重开。复用 Classic 公共表格拖动控件，过程只更新指示线并保护过期手势；拒绝拆散合并格或丢失冲突直接边框的移动，未选中手柄和 Shift 点击不会误启动重排。

- Add underline styles and colours to OFD character formatting. Single, thick, double and word-only underlines compile to exact standard filled PathObjects in the chosen colour or the text colour, reopen from the saved editing metadata and are replaced without accumulating; dotted, dashed and wavy styles stay unavailable until the format package can write multi-segment paths. The shared underline gallery is also available from the neutral `@quirekit/editor-ui/vue/formatting` entry without loading editor extensions at runtime.

  为 OFD 字符格式新增下划线线型与颜色。单线、粗线、双线和仅文字下划线按所选颜色或文字颜色编译为精确的标准填充 PathObject，重开时由编辑元数据恢复，再次保存不会累积；点线、虚线和波浪线在格式包支持多段路径前暂不开放。共享下划线图库同时从中性入口 `@quirekit/editor-ui/vue/formatting` 导出，运行时不再加载编辑器扩展。

- `@quirekit/editor-ui` adds the `./formatting`, `./vue/object` and `./vue/floating-panel` subpaths, which load neither the document core nor the view engine; the package root and `./vue` still export the same names. The object frame now uses `resizeDrawingFrame` and `rotateDrawingFrame`, which move from the view engine into `@quirekit/drawing-geometry` together with `moveDrawingFrame`; the view engine's drawing controller keeps its behaviour and calls them.

  `@quirekit/editor-ui` 新增 `./formatting`、`./vue/object`、`./vue/floating-panel` 子入口，不加载文档内核与视图引擎；包根与 `./vue` 仍导出相同名称。对象外框改用从视图引擎移入 `@quirekit/drawing-geometry` 的 `resizeDrawingFrame`、`rotateDrawingFrame`（另有 `moveDrawingFrame`），视图引擎的绘图控制器行为不变，改为调用它们。

- Keep the shared ruler's track and unit switch hidden until a page has been projected, so they no longer collect at the corner of the ruler strip while a document is loading.

  共享标尺在页面投影出来之前不再绘制刻度条和单位按钮，文档加载时它们不会挤在标尺左上角。

- `EditorSealForm` from `@quirekit/editor-ui/vue/seal` designs a seal appearance from a preset, with name, horizontal text, centre text, code, size, border and a live preview. `createOFDDraftSealSource` lists designed appearances as seal candidates that can be placed to try a layout but never signed: signing one fails with an explanation and keeps the placement for a real seal.

  `@quirekit/editor-ui/vue/seal` 的 `EditorSealForm` 可从预设制作印章图样，编辑名称、横排文字、中心文字、编码、尺寸与边框并实时预览。`createOFDDraftSealSource` 把制作的图样作为印章候选列出，可以放置试排，但不能签署：用图样签署会失败并说明原因，章位保留，可换成正式印章。

- Add `@quirekit/renderer/text-line-box`, the Word line-box rule shared by Classic and other editors (`resolveTextLineBox`, `resolveTextFontLineExtents`), and `EditorLineSpacingList` with `editorLineSpacingMultiples` and `editorLineSpacingShortcuts` in `@quirekit/editor-ui`, the Classic line-spacing menu for editors that do not use ProseMirror.

  新增 `@quirekit/renderer/text-line-box`，即 Classic 与其他编辑器共用的 Word 行盒规则（`resolveTextLineBox`、`resolveTextFontLineExtents`）；`@quirekit/editor-ui` 新增 `EditorLineSpacingList` 及 `editorLineSpacingMultiples`、`editorLineSpacingShortcuts`，供不使用 ProseMirror 的编辑器复用 Classic 行距菜单。

- Move the horizontal-rule presets and style normalization to `@quirekit/extension-authoring` (re-exported unchanged by `@quirekit/extension-horizontal-rule`), and add `EditorHorizontalRuleGallery`, `EditorSymbolPicker` and `editorSymbolGroups` to `@quirekit/editor-ui`, the Classic divider gallery and symbol picker for editors that do not use ProseMirror.

  将分隔线预设与样式规范化移到 `@quirekit/extension-authoring`（`@quirekit/extension-horizontal-rule` 原样再导出），并在 `@quirekit/editor-ui` 新增 `EditorHorizontalRuleGallery`、`EditorSymbolPicker` 与 `editorSymbolGroups`，供不使用 ProseMirror 的编辑器复用 Classic 的分隔线图库与符号面板。

- Share the grouped shape catalog through `drawingShapeCatalog` in `@quirekit/drawing-geometry`, and its thumbnails and gallery through `createDrawingShapePreview` and `EditorUIShapeGallery` (`@quirekit/editor-ui/vue/shapes`). The Classic shape picker now uses them and behaves as before.

  分组形状目录改由 `@quirekit/drawing-geometry` 的 `drawingShapeCatalog` 提供，缩略图与图库改由 `createDrawingShapePreview` 与 `EditorUIShapeGallery`（`@quirekit/editor-ui/vue/shapes`）提供；Classic 形状选择器改用它们，行为不变。

- Add a host-owned signature and seal library with typed, drawn and cleaned-photo signatures, shared creation and management controls, ordinary image insertion in Classic and OFD, and certificate bindings that retain each library item's identity. Fill reserved placements at the chosen appearance’s physical size while retaining their identity and page-edge rules. Protect visible SignedData signature appearances, reject stale signing appearances, and support atomic floating-image insertion on empty OFD pages.

  新增由宿主持久化的签名与印章库，支持输入、手绘、照片去底签名，共享创建与管理界面，Classic 与 OFD 普通图片插入，以及保持库项身份的证书绑定。支持为已有预留章位选用图样，并保留身份与页边规则。数字签名外观随 SignedData 受到保护，拒绝使用已过期的签署图样，并支持在 OFD 空白页原子插入浮动图片。

- The shared symbol picker shows borderless symbols in a compact ten-column grid that highlights on hover and scrolls inside its popup, grouped as numbering, marks, arrows, math, units and signs, and punctuation, with each pair of brackets as one entry.

  共用的插入符号面板改为无边框的紧凑十列网格，悬停时显示浅底、内容多时在面板内滚动；分组改为序号、标记、箭头、数学、单位与符号、标点，成对括号占一格。

- The shared table chrome accepts `columnRailYields`: when the column rail would lie over text right above the table, it stays transparent until the pointer reaches it or its handle, so the line it covers stays readable.

  共享表格操作条新增 `columnRailYields`：列选择条会压在表格正上方的文字上时保持透明，指针移到选择条或其手柄上才显示，被它覆盖的那一行文字不再被挡住。

- Show a pointer cursor on the shared table controls that insert rows and columns.

  表格的插入行和插入列按钮悬停时显示手型光标。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

## 0.0.3

## 0.0.2

### Patch Changes

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

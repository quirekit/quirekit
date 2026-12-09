# @quirekit/classic-editor

## 0.3.3

### Patch Changes

- Stop bundling Vue in the default Classic entries, so Vue apps that use `/vue` together with Classic DOCX or Pro no longer render a blank editor with `Cannot read properties of null (reading 'ce')`. The default and `/vue` entries now share one build and import Vue from the host; `vue` is a required peer dependency. The DOCX README example now passes the default Word document.

  Classic 默认入口不再内置 Vue，Vue 应用同时使用 `/vue` 与 Classic DOCX 或 Pro 时，不会再出现编辑器空白并报 `Cannot read properties of null (reading 'ce')`。默认入口与 `/vue` 入口改为同一次构建、从宿主导入 Vue，`vue` 改为必需的 peer 依赖。DOCX README 示例补上默认 Word 文档。

- The font list always offers SimHei (黑体) and Arial. A listed font missing on this computer is marked Substitute with the font actually used to display it. The runtime gains `resolveFontFamily` for host font resolution.

  字体列表始终列出黑体和 Arial；本机缺少的字体标“替代”并写明实际显示用的字体。运行时新增 `resolveFontFamily`，用于查询本机实际使用的字体。

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

- Text draws Word's text fill, text outline and text shadow effects, including gradient and hollow WordArt text, in both Canvas and SVG, and keeps them through DOCX import and export. The text panel's new WordArt effects section sets the fill, outline and shadow of the selected text.

  文字按 Word 的方式绘制文本填充、文本轮廓和文字阴影效果，包括渐变艺术字和空心字，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。文字面板新增“艺术字效果”分组，可以设置所选文字的填充、轮廓和阴影。

## 0.3.2

### Patch Changes

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

- Classic can now remove only direct formatting, as Word's Ctrl+Space and Ctrl+Q do: the new `resetCharacterFormatting()` and `resetParagraphFormatting()` commands keep paragraph styles such as Heading 1, while Clear formatting still matches Word's Clear All Formatting. Both are bound to Ctrl+Space and Ctrl+Q and appear in the text context menu under Clear formatting.

  Classic 现在可以像 Word 的 Ctrl+Space 与 Ctrl+Q 一样只去掉直接格式：新命令 `resetCharacterFormatting()` 与 `resetParagraphFormatting()` 保留标题 1 等段落样式，“清除格式”仍对应 Word 的“清除所有格式”。两条命令绑定 Ctrl+Space 与 Ctrl+Q，并出现在文本右键菜单的“清除格式”子菜单中。

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- Import and export results list only records with a visible effect in the technical report, and an object kept without a preview is reported as an unavailable preview instead of a general request to check the file.

  导入导出结果的技术报告只列有实际影响的记录；没有预览的保留对象提示为“部分图像或预览不可用”，不再笼统提示“建议核对文件内容”。

- Applying inline code or changing a character style while tracking changes is now recorded as a formatting revision and round-trips through DOCX; in Classic, inline code combines with other formatting as Word's code style does.

  修订模式下套用行内代码或更换字符样式会记为格式修订，并能经 DOCX 往返；Classic 中的行内代码与 Word 的代码样式一样可以叠加其他格式。

## 0.1.0

### Patch Changes

- Show routine file outcomes in the Classic status area and keep recovery actions next to the document. Combine repeated compatibility notes into localized explanations, retain technical reports for support, and treat drawing identity repairs as routine import processing.

  在 Classic 状态区显示日常文件操作结果，在文档旁提供失败后的处理操作。将重复兼容记录合并为本地化说明，保留可复制的技术报告，并将绘图内部编号重分配作为常规导入处理。

- The Classic edit bar keeps its panel open when color, case and other commands return focus to the document, so the keyboard no longer replaces it; contributions can set `mobile: false` to stay off the edit bar, which paragraph settings now does; side panels opened on a phone take their full drawer width.

  Classic 编辑栏在颜色、大小写等命令把焦点还给正文时保持面板打开，不再被键盘顶掉；贡献可用 `mobile: false` 不进入编辑栏，段落“格式设置”已改为如此；手机上打开的侧栏恢复完整抽屉宽度。

- The Classic edit bar puts undo and redo in the top bar, lists pictures, tables and links first under Insert, fills its panels with the desktop ribbon controls, opens font and size choices from the bottom; contributions can set `mobileOrder` and an item-level `mobile` placement.

  Classic 编辑栏把撤销、重做放到顶栏，插入面板先列图片、表格、链接，面板沿用桌面控件外观并连续排满，字体与字号从底部弹出选择；贡献可声明 `mobileOrder` 与控件级的 `mobile` 归属。

- `@quirekit/classic-editor/headless` now exports `resolveClassicDocumentOutlineLevel`, which reads a node's outline level from the extensions' declarations, so exporters can build a document outline without mounting the editor.

  `@quirekit/classic-editor/headless` 新增导出 `resolveClassicDocumentOutlineLevel`：按各扩展的声明读取节点的大纲层级，导出程序无需挂载编辑器即可生成文档大纲。

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- After the outline is closed, a button at the top-left corner of the document brings it back, so reopening it no longer requires the View tab. The outline header now carries the matching collapse icon instead of a close mark.

  收起大纲后，文档左上角会出现一个按钮，点击即可重新显示大纲，不必再到“视图”页签里打开。大纲标题栏的关闭叉号也换成了与之成对的收起图标。

- On narrow screens Classic replaces its ribbon with the shared edit bar: Text, Paragraph and Insert open panels in the keyboard's place, every other task sits under More, and ribbon groups can declare `mobile: "text" | "paragraph"` to join a panel.

  窄屏下 Classic 用公共编辑栏取代功能区：文本、段落、插入打开的面板占用键盘的位置，其余页签放在“更多”里；功能区分组可用 `mobile: "text" | "paragraph"` 归入对应面板。

- On narrow screens, an open side panel now fully covers the document: the caret, touch handles and selection menus no longer show through it or take touches behind its dismiss layer.

  窄屏下打开侧边面板时会完整盖住正文：光标、触控拖柄和选区菜单不再透到面板上面，也不会隔着关闭遮罩接到触摸。

- Classic's OFD export gains an `editableSemantics` option. It writes the OFD editor's records for body paragraphs onto the saved package, so the QuireKit OFD editor opens the file as its own document: paragraphs, headings and paragraphs split across pages are recognized and can be edited, while every drawing stays byte-for-byte as exported. Documents with body content not yet covered get no records and the export report says why. With the option on, the paper is written to a background template as OFD intends, through the renderer's new `pageBackgroundTemplate` plan option. Fixed-layout frames now report each page's body rectangle, and the OFD editor exports `ofdFlowSourceSignature`.

  Classic 的 OFD 导出新增 `editableSemantics` 选项：在导出文件上写入 OFD 编辑器的正文段落记录，QuireKit OFD 编辑器会把它当作自己的文档打开，段落、标题和跨页段落都能识别和编辑，所有绘制对象与导出时逐字节一致。正文里有暂未覆盖的内容时不写记录，并在导出报告里说明原因。开启后，纸张按 OFD 的做法写入背景模板，由渲染器新增的计划选项 `pageBackgroundTemplate` 完成。固定版面帧现在会给出每页的版心矩形，OFD 编辑器导出了 `ofdFlowSourceSignature`。

- Classic's editable OFD exports now carry body tables that fit on one page as the OFD editor's tables: merged cells, cell fills and solid borders are kept, the borders and fills are redrawn the way the editor draws them, and each cell's text becomes an editable cell region, so the table can be typed into, have rows and columns inserted, and be undone in the OFD editor. Tables split over pages, cells aligned to the middle or bottom, and lists inside cells still leave the export without editing records, and the report says why. Classic's fixed-layout frame now also returns the root of its layout, and the OFD editor exports `normalizeOFDBorders` and `ofdTableRecordChange`.

  Classic 的可编辑 OFD 导出现在把一页之内的正文表格写成 OFD 编辑器的表格：保留合并单元格、单元格底色和实线边框，边框与底色按编辑器的画法重画，每个单元格的文字成为可编辑的单元格区域，在 OFD 编辑器里可以直接输入、插入行列并撤销。跨页的表格、垂直居中或底端对齐的单元格以及单元格里的列表，暂时仍整篇不写编辑记录，导出报告会说明原因。Classic 的固定版面帧同时返回排版树的根节点，OFD 编辑器导出了 `normalizeOFDBorders` 与 `ofdTableRecordChange`。

- Editable OFD exports now carry each body paragraph's page break before, keep with next, keep lines together and widow control settings, styles included, so a heading that starts a new page in Classic still does after the document is edited in the OFD editor. `@quirekit/classic-editor/headless` adds `createClassicEditorParagraphPaginationReader`, which reads a paragraph's effective pagination policy from the editor's layout profile.

  可编辑的 OFD 导出写入正文段落的段前分页、与下段同页、段中不分页和孤行控制（含样式继承），在 OFD 编辑器中编辑后，Classic 里另起一页的标题仍从新页开始。`@quirekit/classic-editor/headless` 新增 `createClassicEditorParagraphPaginationReader`，从编辑器的排版配置读出段落的有效分页设置。

- Complete the shared Classic OFD export pipeline with local table fallback, document grids, paragraph typography, caption directories and rendered pagination fields. Preserve unsupported content with specific diagnostics and keep right-aligned directory page numbers stable during editing.

  补齐 Classic OFD 的统一导出流程，支持逐表局部回退、文档网格、段落断行策略、题注目录及实际排版页码域。无法表达的内容按原样保留并给出具体说明，修复编辑时右对齐目录页码的浮点误差抖动。

- Typing in a long document no longer re-resolves the outline level of every paragraph in the section: the outline panel keeps each node's level and resolves only the edited paragraph. In a 6000-paragraph document this removes about 5 ms from every keystroke.

  在长文档里输入时，大纲面板不再对分节里的每个段落重新判断大纲级别：每个节点的级别会被保留，只解析被编辑的段落。6000 段的文档里每次按键少约 5 ms。

- Accept GIF, WebP, AVIF, BMP and SVG when inserting or replacing a picture in Classic. The picture preview plays GIFs and DOCX saves their original bytes. WebP, AVIF, BMP and SVG are stored as PNG with decoded transparency, and preview downloads use the stored format's file name.

  Classic 插入和替换图片支持 GIF、WebP、AVIF、BMP 和 SVG。GIF 在图片预览中播放，DOCX 保留原始动图。WebP、AVIF、BMP 和 SVG 转存为保留透明度的 PNG，预览下载使用对应存储格式的文件名。

- Move the page toward the start when the review rail would otherwise overflow, so a workspace wide enough for the page and the rail no longer scrolls horizontally. A workspace too narrow for both keeps the page centered.

  工作区放得下页面和审阅栏时，页面向左让位，不再出现横向滚动；确实放不下时页面保持居中。

- Align the two rows of the text-selection toolbar so they end at the same edge, and give the "Change Case" submenu its icon in the More menu.

  选区浮动工具栏的两行右侧对齐；“更多”菜单里的“更改大小写”补上图标。

- Keep the selected shape's toolbar clickable beside the block handle in Classic. Paste a copied shape next to the selected one, with its own editable text and a single undo step.

  Classic 选中形状时，工具栏和左侧块手柄各自保持可操作。粘贴会在所选形状旁生成带独立可编辑文字的副本，并可一次撤销。

- The Classic find and replace panel again carries its `qk-classic-search*` class names and `qk-classic-search-result-*` row ids beside the shared ones, through the new optional `legacyClassPrefix` of `EditorUISearchPanel`. Block insert search results without an icon show an empty slot again instead of the paragraph icon.

  Classic 查找替换面板重新带上 `qk-classic-search*` 类名和 `qk-classic-search-result-*` 行 ID（与公共类名并存），由 `EditorUISearchPanel` 新增的可选项 `legacyClassPrefix` 提供。块插入搜索中没有图标的条目恢复为空图标位，不再显示正文图标。

- Typing in the Classic editor no longer rerenders the task tabs, the zoom control, the title bar or the color buttons when nothing they show has changed, which shortens the work done on every keystroke.

  在 Classic 编辑器里输入文字时，任务页签、缩放控件、标题栏和颜色按钮在显示内容没有变化的情况下不再重新渲染，每次按键要做的工作更少。

- Show both collapsed sidebars as matching borderless icons on the ruler row, each naming what it reveals: the outline on the left, comments and revisions on the right. Sidebar panel contributions accept an optional `icon` for this control.

  收起的左右侧栏统一显示为标尺行两端的无边框图标，图标表明展开后的内容：左侧是大纲，右侧是批注与修订。侧栏面板贡献新增可选的 `icon` 字段。

- Media assets gain a `file` kind for opaque bytes of any type. Classic hosts that save such assets with the document can list `file` in `persistedKinds`; imported Word documents then keep embedded fonts and other preserved binaries in the asset repository instead of inside the document JSON, and export restores them unchanged. Hosts that do not declare it keep the current inline behavior.

  媒体资源新增 `file` 种类，承载任意类型的二进制。随文档保存这类资源的 Classic 宿主可在 `persistedKinds` 中声明 `file`，此后导入的 Word 文档会把内嵌字体等保留的二进制放进资源仓库而不是文档 JSON，导出时原样恢复。未声明的宿主保持现有的内联行为。

- Classic shows a placeholder page in the workspace while the document waits for its first layout, both when the page opens and while switching between Canvas and SVG, instead of an empty grey area. Switching to SVG no longer reflows the whole document twice afterwards, so the page responds right after the switch: SVG text measurement skips the inline-object placeholder character and keeps a cache as large as Canvas. Dragging or resizing a drawing in SVG keeps its image in the preview. `@quirekit/renderer` exports `QuireBrowserTextMetricsCache`.

  Classic 在文档等待第一次排版时，于工作区显示一张页面骨架，打开页面和在 Canvas 与 SVG 之间切换时都是如此，不再是一片空白的灰色区域。切换到 SVG 后不再紧接着整篇重排两次，切换完成即可正常操作：SVG 测宽跳过行内对象的占位字符，测宽缓存与 Canvas 一样大。在 SVG 下拖动或缩放绘图对象时，预览中的图片不再消失。`@quirekit/renderer` 导出 `QuireBrowserTextMetricsCache`。

- Add a dedicated `documentOutline` icon and use it for every outline entry, so the outline no longer shares the tree icon with mind maps. Quire Mind shows its own mind-map mark.

  新增专用的 `documentOutline` 大纲图标，所有大纲入口改用它，不再与思维导图共用树形图标；Quire Mind 的标识改用思维导图图标。

- Share popover sizing between Classic and the OFD editor. `EditorListPresetGallery` gains a `width` option (`compact` by default, `wide` for document toolbars) and the underline gallery ships the `qk-editor-underline-popup` surface width, replacing Classic-only rules. Word's highlighter palette moves to `@quirekit/renderer/text-decoration` and is re-exported unchanged by `@quirekit/extension-text-style`; the OFD editor exposes it as `ofdHighlightPaletteRows`.

  Classic 与 OFD 编辑器共用弹层尺寸。`EditorListPresetGallery` 新增 `width` 选项（默认 `compact`，文档工具栏用 `wide`），下划线图库提供 `qk-editor-underline-popup` 弹层宽度，取代仅 Classic 使用的样式规则。Word 荧光笔调色板移入 `@quirekit/renderer/text-decoration`，`@quirekit/extension-text-style` 原样再导出；OFD 编辑器以 `ofdHighlightPaletteRows` 提供。

- Share the block rail between editors: `@quirekit/editor-ui/vue/block-rail` now provides the plus and handle rail, the drag preview, the block type grid, the move and clipboard menu group and the searchable insert panel, and Classic uses them without visible changes.

  块操作条改为编辑器共用：`@quirekit/editor-ui/vue/block-rail` 提供加号与手柄、拖动浮签、块类型网格、移动与剪贴板菜单分组和可搜索的插入面板，Classic 改用这些组件，外观不变。

- OFD export can now embed every face the page mounts through `@font-face`, such as a Medium weight or Zhuque Fangsong, with `createClassicEditorOfdFontSourcesFromStylesheets`. Page faces also stand in for the document font names the editor substitutes them for, so a document asking for 仿宋 embeds the open Fangsong instead of a serif. When OFD draws text with a substitute face, characters follow that face's own widths within the laid-out run, so Latin text no longer spreads apart.

  OFD 导出可通过 `createClassicEditorOfdFontSourcesFromStylesheets` 嵌入页面用 `@font-face` 挂载的所有字体，如中等字重或朱雀仿宋。页面字体还会按编辑器的替代规则代替相应的文档字体名，因此要求“仿宋”的文档会嵌入开源仿宋而不是宋体。OFD 用替代字体绘制文字时，字符按该字体自身宽度在排版宽度内分布，西文不再被拉开。

- Exported DOCX files now carry the page numbers shown in the editor for page, page-count, section and page-reference fields, including table-of-contents page numbers, instead of empty results marked for refresh. Word no longer asks to update these fields on open, and declining keeps the page numbers. Layout snapshots expose the accepted page-dependent text, and the editor instance reads it with `readPaginationText`.

  导出的 DOCX 中，页码、总页数、节和页码引用域（含目录页码）写入编辑器当前显示的页码，不再是带刷新标记的空结果。Word 打开时不再因为这些域询问是否更新，选择“否”也能看到页码。排版快照提供已确认的分页文本，编辑器实例可通过 `readPaginationText` 读取。

- PDF and OFD exports now draw small capitals as the page does, with lowercase letters as capitals at the browser's reduced size, and PDF export synthesizes the bold or italic a face lacks, as the page and OFD export already do.

  PDF 与 OFD 导出现在按页面效果绘制小型大写，小写字母以浏览器的缩小字号画成大写；PDF 导出也会像页面和 OFD 导出一样，合成字体缺少的粗体或斜体。

- Render weights beyond regular and bold from font names. A weight face name such as `Noto Sans SC Light`, `Calibri Light` or `Noto Serif SC Black` falls back to its typographic family at that weight, so canvas measurement, painting and export use the light, medium, semibold or black face; bold on such a font goes one weight heavier. The document keeps the font name unchanged, and the Classic font list offers these weights for application-mounted families that declare them.

  文字可以按字体名呈现常规和加粗以外的字重。`Noto Sans SC Light`、`Calibri Light`、`Noto Serif SC Black` 这类字重字体名缺失时，按同一字族的对应字重绘制，画布量宽、绘制与导出都使用细体、中粗、半粗或特粗字面；这类字体再加粗时加重一档。文档中的字体名保持不变，Classic 字体下拉为声明了多字重的挂载字族列出这些字重。

- Drop caps, text frames and page borders can now be set in the editor. Insert > Drop cap drops or hangs the first letter of a paragraph with a chosen font, number of lines and distance, as Word and WPS do, and a hung letter now sits in the margin. The paragraph settings put paragraphs in a text frame and set its width, position, distance and wrapping. Page > Page borders draws a border around a section's pages with a chosen line, width, color, distance and pages.

  首字下沉、文本框架与页面边框现在可以在编辑器中设置。“插入 → 首字下沉”可像 Word 和 WPS 一样让段落首字下沉或悬挂，并选择字体、下沉行数和距正文，悬挂的首字现在位于页边距中。段落设置可将段落放入文本框架，并设置宽度、位置、距正文和环绕方式。“页面 → 页面边框”可为节的页面添加边框，并选择线型、宽度、颜色、距离和应用的页面。

- Importing a document no longer shows it in fallback fonts first and then reflows it. Import services can await `context.prepareDocument(document)` before committing; Classic uses it to load the web-font faces covering the document's text, within three seconds, so the first layout already measures with the final fonts. Views now relayout on a font `loadingdone` only when new faces actually finished loading, and `refreshFontMetrics({ relayout: false })` resets measurements without scheduling a relayout.

  导入文档时不再先用替代字体显示、再整篇重排。导入服务可以在提交前等待 `context.prepareDocument(document)`；Classic 借此在三秒内加载覆盖文档文字的网页字体，首次排版就用最终字体测量。视图收到字体 `loadingdone` 时，只有确实有新字体加载完成才重排；`refreshFontMetrics({ relayout: false })` 只重置测量、不安排重排。

- Selected pictures, shapes and text boxes share the editors' selection look: a thin outline in the theme colour, round white handles ringed in it, and a round rotate button with an arrow above the frame that turns the object freely. Object toolbars open above the rotate button so it stays within reach. Hosts colour the button through the new `buttonStrokeStyle` and `buttonIconStrokeStyle` object-selection roles, and chrome that opens above a drawing keeps clear of it with `quireDrawingRotationButtonReach` or a target's `controlClearance`.

  选中的图片、形状和文本框改用各编辑器统一的选中样式：主题色细边框、主题色描边的白色圆形手柄，以及框上方带箭头的圆形旋转按钮，可自由旋转对象。对象工具栏改在旋转按钮上方弹出，不再挡住按钮。宿主可通过新增的 `buttonStrokeStyle` 与 `buttonIconStrokeStyle` 选中颜色角色设置按钮颜色；在绘图上方弹出的界面可用 `quireDrawingRotationButtonReach` 或对象目标的 `controlClearance` 让开按钮。

- Reuse the shared SVG surface and bounded font outlines for OFD text, paths, decorations, and selection while preserving native transforms and clipping. Expose isolated outline and formatting entry points, and share searchable document-font fields with Classic. Retain control focus during font updates and restore the text selection when returning from settings after undo/redo. Keep controlled Combobox labels in sync when asynchronous selections update their values and options together.

  OFD 文字、路径、装饰与选区复用公共 SVG 绘制和有界字形轮廓缓存，保留原生变换及裁剪。提供独立的轮廓与格式控件入口，与 Classic 共用可搜索的文档字体字段；字体更新时保留设置控件焦点，撤销重做后关闭设置恢复原文字选区。受控 Combobox 在异步选择同时更新值和选项后保持正确标签。

- Preserve editable Word paragraphs, title roles, terminal page breaks and shared headers in OFD, including upright cropped header pictures. Carry over paragraph alignment and line-edge fitting, and keep fallback glyphs on the existing line grid when their ink fits.

  Word 转 OFD 保留可编辑段落、标题角色、段尾分页及共享页眉，支持保留轴对齐页眉图片的裁剪。按源段落的对齐和行边缘策略重排，回退字形能放进现有网格行时保持行高。

- Add the QuireKit document package (`.qdoc`): a zip holding a manifest, the document JSON and the raw bytes of every asset the document references, with no asset folder when there are none. `@quirekit/media` reads and writes packages without an editor, and Classic offers it next to QuireKit JSON in the import and export menus; importing gives every asset a fresh host identity and accepts the assets only after the document is written.

  新增 QuireKit 文档包（`.qdoc`）：一个 zip，包含清单、文档 JSON 和文档引用的全部资源原始字节，没有资源时不含资源目录。`@quirekit/media` 不依赖编辑器即可读写文档包；Classic 在导入、导出菜单中与 QuireKit JSON 并列提供。导入时每个资源使用宿主分配的新编号，文档写入成功后才接受这些资源。

- Opening a page with Classic no longer shows the document in substitute fonts and then reflows it. The editor loads the web fonts the initial document needs before its first layout, so the page appears once in its final fonts. Views accept `deferInitialRender` and expose `releaseInitialRender()` and `initialRenderPending`; geometry queries made before the release lay the document out at once. Fonts that load later only trigger a relayout when they belong to a family the layout has measured, so interface font previews no longer reflow the document. `@quirekit/renderer` exports `readQuireNormalLineHeightSamples` for hosts that preload fonts.

  打开 Classic 页面时，不再先用替代字体显示文档、再整篇重排。编辑器在第一次排版前加载初始文档需要的网页字体，页面直接以最终字体出现一次。视图新增 `deferInitialRender` 选项以及 `releaseInitialRender()` 与 `initialRenderPending`；解除前的几何查询会立即完成排版。之后才加载的字体只有属于排版测量过的字体家族时才触发重排，界面里的字体预览不再让文档重排。`@quirekit/renderer` 导出 `readQuireNormalLineHeightSamples`，供预加载字体的宿主使用。

- After switching between Canvas and SVG, the page no longer flashes at the left edge before moving to the center. A freshly mounted shell keeps the placeholder page until the paper is first centered, and the placeholder no longer intercepts pointer events.

  在 Canvas 与 SVG 之间切换后，页面不再先闪到左侧再回到中间。新建的壳层在纸张第一次居中前保持显示页面骨架，骨架层也不再拦截指针事件。

- Pictures whose content cannot be displayed now show a designed placeholder that states the reason — the image file is missing, its format is not supported, or it could not be read — in the interface language, instead of a gray "preserved object" box. Imported Word pictures keep their size, position and description; images that fail to load at run time use the same placeholder, and PDF export draws it without a caption. Image commands gain an optional `unavailable` reason, and hosts can supply their own captions through `unavailableImageCopy`.

  无法显示内容的图片现在显示专门设计的默认图，并按界面语言说明原因：图片资源缺失、图片格式不受支持或图片无法读取，不再是写着“已保留的对象”的灰框。导入的 Word 图片保留原尺寸、位置与描述；运行时加载失败的图片使用同一默认图，PDF 导出画不带文字的默认图。图片命令新增可选的 `unavailable` 原因，宿主可通过 `unavailableImageCopy` 提供自己的文案。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

- Text can be raised or lowered by a number of points, as Word's Font › Position does: the value is read from and written to DOCX, the run is drawn at the offset and a large raise or lowering makes room in the line, the Text panel offers a Position field, and tracked formatting changes record and describe it.

  文字支持按磅提升或降低，与 Word“字体 → 位置”一致：DOCX 读写该设置，绘制时按偏移移动文字，偏移较大时行高随之增加；文本面板提供“位置”输入，格式修订会记录并在审阅中显示。

## 0.0.3

## 0.0.2

### Patch Changes

- Expose existing contribution augmentation and render contracts through the Classic headless entry. Make Word layout consume that contract as a declared production type dependency so declaration builds retain the external headless types without bundling product components. Layout runtime behavior is unchanged.

  从 Classic 无界面入口公开既有贡献模块扩充和渲染合同。Word 排版装配通过已声明的生产类型依赖消费该入口，使声明构建保留外部无界面类型而不打包产品组件；排版运行时行为保持一致。

- The default media service gives each new asset a random id (`classic-image-<uuid>`) instead of a per-editor counter, so two people inserting pictures into one shared document no longer produce the same asset id.

  默认媒体服务为新资源生成随机 id（`classic-image-<uuid>`），不再使用编辑器内的计数，两人在同一份共享文档中插入图片时不会再得到相同的资源 id。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

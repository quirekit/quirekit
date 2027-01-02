# @quirekit/core

## 0.5.4

## 0.5.3

### Patch Changes

- Extensions no longer keep a reference to the last extension created from them with `extend()` or `configure()`. A shared extension kept the last editor and its document in memory after the editor was destroyed. The unused `child` property is removed.

  扩展不再记住最近一次用 `extend()` 或 `configure()` 创建出来的扩展。此前编辑器销毁后，共用的扩展仍会把最后一个编辑器和文档留在内存里。没有用到的 `child` 属性已移除。

## 0.5.2

### Patch Changes

- Excerpts that follow their source are no longer treated as something a person pasted. Content with fields inside tracked changes, or fields whose results hold more than text, can now be placed, refreshed and unlinked, and its fields get numbers of their own. Locked controls the excerpt brought no longer stop it from being refreshed or unlinked, while an excerpt inside a control the user locked, or in a protected document, is still refused. Asterisks and underscores in the text stay as they are, and a refused change says why: `protected`, `locked` or `refused`. Programs can mark content they bring from another document with `setQuireDocumentTransfer`.

  跟随来源的引用不再当作用户粘贴处理。修订里有域、或域结果不只是文字的内容，现在也能放入、刷新和断开，域会换上新编号。引用自带的锁住的控件不再妨碍刷新和断开；引用放在用户锁住的控件里、或文档受保护时仍会拒绝。正文里的星号和下划线保持原样，拒绝时会说明原因：`protected`、`locked` 或 `refused`。程序从另一篇文档带入内容时，可以用 `setQuireDocumentTransfer` 标记。

- Paste rules now find their matches at the right place in multi-paragraph pastes and next to inline objects such as pictures or line breaks, so pasting text that contains `*…*` or `_…_` no longer deletes the wrong letters or formats the wrong words. Pasted code blocks keep their text, and `applyPasteRules` also works without a browser.

  粘贴规则在多段粘贴、以及图片和换行等行内对象旁边都能找准位置，粘贴含有 `*…*`、`_…_` 的文字时不再删错字或标错格式。粘贴的代码块保持原文，`applyPasteRules` 在没有浏览器时也能用。

## 0.5.1

### Patch Changes

- Choose a parameter type from the library, drag it into the document or create it without inserting it. Move one occurrence without changing its format or shared answer. Rapid edits and undo or redo in a form can share a rendering frame while preserving each history step. The font picker checks candidate fonts when opened.

  可以从参数库选择类型，拖入正文或仅新建。移动一处参数时保留原格式和共用值。连续填写、撤销和重做可以在同一帧绘制，每一步历史仍然保留。字体菜单在展开时检查候选字体。

- Use the arrow keys to leave a selected parameter placeholder in design mode or move to the previous or next writable occurrence when filling a form. Click a parameter handle to edit its settings without scrolling the document or moving the caret. After moving a parameter by dragging or using the menu, continue typing immediately after it without replacing the answer. Undo typing and moving separately.

  设计时，选中空参数后再按左右键即可移出控件。填写时，左右键从整段提示移到上一处或下一处可填参数。单击正文手柄可编辑参数，页面和光标保持原位。拖动手柄或用菜单移动参数后，光标停在参数后方，可以直接接着写正文，不会覆盖参数值。输入和移动可分开撤销。

- Press Cmd+A or Ctrl+A in a rich text parameter to select only its contents without scrolling away. In fill mode, Select All stays in the current field, including a field inside a rich text answer. Typing at the end of an inline rich text parameter keeps the caret there.

  在富文本参数内按 ⌘A 或 Ctrl+A 只选中其中的内容，页面保持原位。填写时，在内层参数中全选只选该项。行内富文本输入到末尾时，光标也会留在原处。

## 0.5.0

### Patch Changes

- An AI edit no longer deletes rows or columns that are already pending deletion for good, and says so; an operation on a row an earlier one of the same edit deleted fails with that reason. Deleting rows and columns takes an optional `count`. Every write of one AI request, over several edit calls, is one undo.

  AI 编辑不再把已经待删的行、列真的删掉，并说明原因；同一次编辑里，前面已删掉的那一行再被指到，这一项报失败并写明原因。删行、删列可以带 `count` 一次删几行、几列。一次 AI 请求里的所有写入，即使分了几次编辑，按一次撤销就回到请求之前。

- Rows and columns that several operations of one AI edit name are the ones the model read, so "delete row 2, then row 3" deletes those two rows; an operation whose row an earlier one deleted fails. In tracked mode operations on one table are written one after another, as two requests would, and one undo still takes the whole edit back.

  AI 一次编辑里几项操作说的行号、列号都按读出时的表算，"删第 2 行、再删第 3 行"删的就是这两行；前面已删掉目标行的那一项报失败。修订模式下同一张表的几项操作依次分开写，结果和分两次请求相同，按一次撤销仍回到编辑之前。

- Adding, moving or removing a bookmark or an editable range now lands in the right place when the same transaction, such as one AI request, changed earlier text first; removing one no longer deletes characters of the body and fails when its anchors are not where it was found. Notes, floating-object moves and proofing replacements chained after earlier changes are placed correctly too, and `mapTransactionPositionsFromHere` maps positions through only the steps a command adds.

  在同一事务里（例如 AI 的一次调用）先改了前面的文字时，添加、移动、删除书签和可编辑区域现在放在正确的位置；删除时不再误删正文的字，标记不在原处时命令直接失败。接在前面改动之后的脚注插入、浮动对象移动和拼写替换也放得正确；新增 `mapTransactionPositionsFromHere`，只换算命令自己新加的步骤。

- Text copied inside a footnote, endnote, text box or comment can be pasted at the start of a paragraph; nothing used to appear there. The plain text put on the clipboard no longer starts with empty lines.

  在脚注、尾注、文本框或批注里复制的文字，现在可以粘贴到段落开头；以前粘贴后没有反应。复制到剪贴板的纯文字，前面也不再多出空行。

- Copying a text box or a footnote now copies everything it holds. A numbered list inside it keeps its own list definition, so the document saves and the numbers do not turn into another list's bullets. Bookmarks, pictures, tables, formulas, page breaks and nested text boxes inside it paste instead of nothing happening, and every pasted footnote gets its own text box. Anything the receiving document cannot hold is left out and reported. Owners describe what their clipboard resources carry with `quireClipboardResourceContent`, and the clipboard collects and remaps that content together with the pasted content.

  复制文本框或脚注时，里面的内容一起复制。框里的编号列表带着自己的编号定义，存盘不再报错，也不会变成另一个列表的项目符号。框里的书签、图片、表格、公式、分页符和嵌套文本框都能粘贴，不再没有反应；每次粘贴的脚注各有自己的文本框。目标文档放不下的内容会略过并提示。功能用 `quireClipboardResourceContent` 交出剪贴板资源里装着的内容，剪贴板会把它和粘贴的内容一起收集、换编号。

- Footnotes, text boxes, comments, lists and prompts are copied, pasted and removed by one mechanism, which extensions join with `addWordResources()`. In a protected document, footnotes, text boxes and comments can now be pasted into an editable range. An extension listed by several others is installed once.

  脚注、文本框、批注、列表和占位提示的复制、粘贴、清理改由同一套机制处理，扩展用 `addWordResources()` 登记。限制编辑的文档里，可编辑区域现在能粘贴脚注、文本框和批注。多个扩展列出同一个扩展时只安装一次。

- A pasted copy of a footnote, endnote or comment that holds a text box now gets the text of the box, as saving to DOCX does, instead of the box. An extension can change what comes with pasted content before it is read, with the editor prop `quireClipboardPastedResources`.

  复制里面有文本框的脚注、尾注或批注，粘贴后新的一份只留框里的文字，和存成 DOCX 的结果一致。扩展可以用编辑器属性 `quireClipboardPastedResources`，在粘贴内容带来的数据被读取之前先改写它。

- Text copied with a footnote, endnote or text box whose field runs over two paragraphs now pastes with the note and its field under a new identity, and text copied from one text box, note or header into another pastes as their paragraphs. A paste a document rule still refuses as copied goes in as its text, the result says `textOnly`, and Classic shows a notice; when even the text cannot go in, Classic says nothing was pasted.

  复制带脚注、尾注或文本框的文字时，里面跨两段的域现在随注释一起粘贴并换新编号；从一个文本框、注释或页眉复制到另一个里的文字按段落粘贴。文档规则仍不接受原样内容时只粘贴其中的文字，结果带 `textOnly`，Classic 给出提示；连文字也放不进时，Classic 提示未粘贴。

- A command now returns `false` when tracked changes refuse the AI edit it made, and the editor emits `transactionRefused`. Before, the document stayed as it was while the command reported success.

  AI 的改动记不成修订而没有执行时，命令现在返回 `false`，编辑器同时发出 `transactionRefused` 事件。以前文档没有变，命令却报告成功。

- `WordNumbering` no longer handles the general list nodes `bulletList`, `orderedList` and `listItem`: a Word list is a paragraph with numbering, and `createWordListContainerDocxCodecs` and the exports for tracking changes to these nodes are removed. An editor that combines `ClassicEditorKit` with `ClassicWordKit` itself should turn them off with `ClassicEditorKit.configure({ bulletList: false, orderedList: false, listItem: false, listKeymap: false })`; pasted lists then become numbered paragraphs. Left on, their text is saved to DOCX without numbering and reported as `export-node-text-fallback`, and a strict export fails. `createClassicWordPreset` already turns them off. List commands in `@quirekit/core` no longer attach a `quirekit.list-containers` semantic operation to their transactions.

  `WordNumbering` 不再处理通用列表节点 `bulletList`、`orderedList` 和 `listItem`：Word 的列表就是带编号的段落。`createWordListContainerDocxCodecs` 和给这几种节点记修订的导出一并移除。自己组合 `ClassicEditorKit` 与 `ClassicWordKit` 的编辑器，要用 `ClassicEditorKit.configure({ bulletList: false, orderedList: false, listItem: false, listKeymap: false })` 关掉它们，关掉后粘贴进来的列表会成为带编号的段落。不关的话，存成 DOCX 时只留文字、没有编号，并报告 `export-node-text-fallback`；严格导出会失败。`createClassicWordPreset` 本来就是关着的。`@quirekit/core` 的列表命令不再给事务加上 `quirekit.list-containers` 语义操作。

- With tracked changes on, each replacement of Replace All is now its own change, listed and accepted or rejected alone, while one undo still takes them all back. Commands that make several separate edits in one transaction declare them with `setQuireEditStarts`.

  开着修订时，“全部替换”的每一处各是一条修订，可以单独接受或拒绝，一次撤销仍全部还原。一个事务里做几处互不相干的修改的命令，用 `setQuireEditStarts` 写明每一处从哪一步开始。

- Extensions register what tracked changes need to know of their data: a property socket names the key its former value is kept under, `kept` lists keys that hold what a file wrote, and `paragraphMarkFormat` says where paragraphs keep the formatting of their mark. Paragraphs, numbering and the DOCX layer register theirs, and core exports `QUIRE_BLOCK_ID_ATTRIBUTE`.

  扩展自己登记修订需要知道的数据：属性插座写明旧值存在哪个键下，`kept` 列出存文件原样内容的键，`paragraphMarkFormat` 说明段落标记的格式存在哪里。段落、编号和 DOCX 读写层各自登记，core 导出 `QUIRE_BLOCK_ID_ATTRIBUTE`。

- Text with a solid Word text fill is now drawn in the color and opacity of that fill, as in Word. Choosing a font color removes the solid fill from the selected text so that the new color shows.

  带纯色“文本填充”的 Word 文字现在按填充的颜色和不透明度绘制，与 Word 一致。改字体颜色时会去掉所选文字的纯色填充，新颜色能直接看到。

- WordArt fill, outline and shadow are set in the Text panel. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, outline width, dash and transparency, and the shadow's color, blur, distance and angle. Rectangular and path gradients are drawn as such instead of as radial ones.

  艺术字的填充、轮廓和阴影在“文本”面板设置。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，轮廓的粗细、线型和透明度，阴影的颜色、模糊、距离和角度。矩形和路径渐变按各自的样子绘制，不再画成径向渐变。

- Letters are kerned only where the document turns kerning on, adjacent full-width punctuation is squeezed only in kerned text, a line gives up at most 0.59 of a character to keep its last mark, and spaces beside Chinese text are half a character wide when the document balances full-width and half-width characters. Line breaks in imported Word documents move accordingly.

  只有文档开启了字距调整的文字才调整西文字距、挤压相邻全角标点；一行最多让出 0.59 个字宽来收进行末标点；文档开启“平衡全角半角字符宽度”时，中文旁的空格为半个汉字宽。导入的 Word 文档换行位置随之变化。

- Text in FZXiaoBiaoSong GBK, the font of official document mastheads and titles, shows in Noto Serif SC where that font is not installed. It used to show in a sans-serif font.

  没有安装“方正小标宋\_GBK”时，公文的发文机关标志和标题改用思源宋体显示，以前会显示成黑体。

## 0.4.0

### Patch Changes

- Classic keeps text with a shared DOCX width on one line across formatting changes, including compressed headings with extra spacing after the last character. Changing the character scale releases the shared width and applies the new percentage to the selection. Undo restores the original width.

  Classic 导入 DOCX 时，同一组“调整宽度”的文字会整组排版，即使字距或颜色不同，压缩标题的末字也不会单独换行。手动修改字符缩放时会解除该组定宽，只改变选中文字的比例。撤销可恢复原来的定宽。

## 0.3.3

### Patch Changes

- Text draws Word's text fill, text outline and text shadow effects, including gradient and hollow WordArt text, in both Canvas and SVG, and keeps them through DOCX import and export. The text panel's new WordArt effects section sets the fill, outline and shadow of the selected text.

  文字按 Word 的方式绘制文本填充、文本轮廓和文字阴影效果，包括渐变艺术字和空心字，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。文字面板新增“艺术字效果”分组，可以设置所选文字的填充、轮廓和阴影。

## 0.3.2

### Patch Changes

- Character borders from Word (`w:bdr`) now display around the text: adjacent runs with the same border share one box, and double borders paint both lines in Canvas and SVG. The border is kept as a `textBorder` attribute on the textStyle mark and written back on export.

  Word 的字符边框（`w:bdr`）现在会显示在文字周围：相邻且边框相同的文字共用一个框，双线边框在 Canvas 与 SVG 中都画出两条线。边框作为 textStyle 标记的 `textBorder` 属性保存，导出时写回。

- Floating pictures and shapes placed by alignment can now be dragged with any wrapping style; the drop keeps the same reference and stores the new offset. Switching between moving with text and fixing on the page rebases both axes without moving the object, DOCX export no longer fails for a page-placed object set to move with text, and a new More Layout Options dialog edits the horizontal and vertical reference and offset.

  按对齐方式定位的浮动图片与形状在任何环绕方式下都能拖动，放手后保留原定位基准并写入新偏移。切换“随文字移动”与“固定在页面上”时两个方向都换算基准、位置不变；按页面定位的对象改为随文字移动后导出 DOCX 不再失败；新增“其他布局选项”对话框，可修改水平、垂直定位基准与偏移。

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Keep lists and pictures when Classic content is pasted into other applications. Copied HTML writes numbered paragraphs as nested `ol`/`ul` lists with start values and list styles, and with Word's `mso-list` references and `@list` definitions, so Word keeps levels, number formats, number text and start values; copied pictures carry their image data as a `data:` address sized in pixels and points. Extensions rewrite copied HTML through the new `quireClipboardHtml` editor prop, and `WordPictureClipboardHtml` writes pictures with the instance media resolver. A media resolver chain now answers synchronously while all of its resolvers do.

  Classic 内容粘贴到其他应用时保留列表与图片。复制的 HTML 把编号段落写成嵌套的 `ol`/`ul`（带起始值与列表样式），并带 Word 的 `mso-list` 引用和 `@list` 定义，Word 粘贴后保留级别、编号格式、编号文字与起始值；复制的图片以 `data:` 地址带上图片数据，并写明像素与磅尺寸。扩展通过新的编辑器属性 `quireClipboardHtml` 改写复制的 HTML，`WordPictureClipboardHtml` 用实例的媒体解析器写出图片。媒体解析链在各解析器都同步返回时同步返回。

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- Name Wang Yishuai (王一帅) and 上海轻书远行信息科技有限公司 as the copyright holders in the MIT license text and third-party notices of every package, and add `author` and `contributors` to the package manifests. The license terms are unchanged.

  所有包的 MIT 许可文本与第三方声明把著作权人写为王一帅与上海轻书远行信息科技有限公司，包清单增加 `author` 与 `contributors` 字段。许可条款不变。

- Make lookups in parents with many children independent of their position: pruned traversals compare a wide parent with its previous version instead of testing every child, and the display list reads paragraph text and task state through an offset index. Typing near the end of a long flat document no longer walks the blocks before the caret for these lookups.

  子节点很多的父节点上的查找不再随位置变慢：剪枝遍历只和上一个版本比较子节点，显示列表取段落文字与任务状态改用偏移表二分。在长文档末尾输入时，这些查找不再从头数过前面的块。

- Render weights beyond regular and bold from font names. A weight face name such as `Noto Sans SC Light`, `Calibri Light` or `Noto Serif SC Black` falls back to its typographic family at that weight, so canvas measurement, painting and export use the light, medium, semibold or black face; bold on such a font goes one weight heavier. The document keeps the font name unchanged, and the Classic font list offers these weights for application-mounted families that declare them.

  文字可以按字体名呈现常规和加粗以外的字重。`Noto Sans SC Light`、`Calibri Light`、`Noto Serif SC Black` 这类字重字体名缺失时，按同一字族的对应字重绘制，画布量宽、绘制与导出都使用细体、中粗、半粗或特粗字面；这类字体再加粗时加重一档。文档中的字体名保持不变，Classic 字体下拉为声明了多字重的挂载字族列出这些字重。

- Importing a document no longer shows it in fallback fonts first and then reflows it. Import services can await `context.prepareDocument(document)` before committing; Classic uses it to load the web-font faces covering the document's text, within three seconds, so the first layout already measures with the final fonts. Views now relayout on a font `loadingdone` only when new faces actually finished loading, and `refreshFontMetrics({ relayout: false })` resets measurements without scheduling a relayout.

  导入文档时不再先用替代字体显示、再整篇重排。导入服务可以在提交前等待 `context.prepareDocument(document)`；Classic 借此在三秒内加载覆盖文档文字的网页字体，首次排版就用最终字体测量。视图收到字体 `loadingdone` 时，只有确实有新字体加载完成才重排；`refreshFontMetrics({ relayout: false })` 只重置测量、不安排重排。

- Opening a document from JSON lets nodes with the same type, attributes and marks share one attributes object and one mark set, the way word processors keep one copy of repeated formatting. The document is unchanged and every node remains its own object. On a 177-page Word document the production build's resident heap drops from 416 to 358 MiB and the smallest JS heap that can open it from about 820 to 760 MiB.

  由 JSON 打开文档时，类型、属性与标记都相同的节点共用同一个属性对象和同一组标记，如同文字处理软件只保存一份重复的格式。文档内容不变，每个节点仍是独立对象。177 页的 Word 文档在生产构建下常驻堆从 416 MiB 降到 358 MiB，能打开它的最小 JS 堆从约 820 MiB 降到 760 MiB。

- Add reusable OFD extensions with `Extension.create()`, configuration, inheritance, instance-local lifecycle state, described commands and atomic command chains. Share engine-neutral configuration and command-description contracts with Classic and MSFE while preserving existing APIs and source-preserving OFD transactions. Command descriptions prepare OFD for AI integration without exposing model tools yet.

  OFD 新增 `Extension.create()`、配置继承、实例独立生命周期状态、自描述命令和原子命令链。与 Classic、MSFE 复用无引擎依赖的配置及命令描述合同，同时保留旧接口与原件保留事务。命令描述为 OFD AI 接入提供基础，本轮尚未开放模型工具。

- Opening a page with Classic no longer shows the document in substitute fonts and then reflows it. The editor loads the web fonts the initial document needs before its first layout, so the page appears once in its final fonts. Views accept `deferInitialRender` and expose `releaseInitialRender()` and `initialRenderPending`; geometry queries made before the release lay the document out at once. Fonts that load later only trigger a relayout when they belong to a family the layout has measured, so interface font previews no longer reflow the document. `@quirekit/renderer` exports `readQuireNormalLineHeightSamples` for hosts that preload fonts.

  打开 Classic 页面时，不再先用替代字体显示文档、再整篇重排。编辑器在第一次排版前加载初始文档需要的网页字体，页面直接以最终字体出现一次。视图新增 `deferInitialRender` 选项以及 `releaseInitialRender()` 与 `initialRenderPending`；解除前的几何查询会立即完成排版。之后才加载的字体只有属于排版测量过的字体家族时才触发重排，界面里的字体预览不再让文档重排。`@quirekit/renderer` 导出 `readQuireNormalLineHeightSamples`，供预加载字体的宿主使用。

- Text can be raised or lowered by a number of points, as Word's Font › Position does: the value is read from and written to DOCX, the run is drawn at the offset and a large raise or lowering makes room in the line, the Text panel offers a Position field, and tracked formatting changes record and describe it.

  文字支持按磅提升或降低，与 Word“字体 → 位置”一致：DOCX 读写该设置，绘制时按偏移移动文字，偏移较大时行高随之增加；文本面板提供“位置”输入，格式修订会记录并在审阅中显示。

## 0.0.3

## 0.0.2

### Patch Changes

- Typing in long documents does less work per keystroke. The delete observer no longer replays a transaction that removed nothing, and the block catalog collects block facts on first use instead of on every document change.

  长文档中每次按键的计算量更小：删除观察器不再重放未删除任何内容的事务，块目录改为首次读取时才收集块信息，而不是每次文档变化都重建。

- Mounted views add an optional `getStructuredRangeRects(range, sourceDocument)` query that returns the client boxes of the table cells inside a range, so a remote cell selection can be drawn as whole cells like the local one.

  挂载视图新增可选查询 `getStructuredRangeRects(range, sourceDocument)`，返回范围内各表格单元格在页面中的框，协作者的单元格选区因此能像本地一样画成整格底色。

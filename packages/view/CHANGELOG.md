# @quirekit/view

## 0.5.4

## 0.5.3

## 0.5.2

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

- Option+Backspace (Ctrl+Backspace on Windows) deletes the word before the caret and Cmd+Backspace deletes to the start of the line, with the matching forward deletions; with tracking on they record a tracked deletion.

  Option+退格（Windows 上为 Ctrl+退格）删除光标前的词，Cmd+退格删除到行首，向后删除同理；开启修订时记为修订删除。

- Keep typing in the header or footer you are looking at. Inserting a page number into a footer shared with the previous section, or turning "link to previous" off, now moves the caret and the editing session to the section's own footer in the same step, and one undo brings both back. A separated footer shows its own page number instead of repeating "1", and undo works from the keyboard while a header or footer is being edited. Editing ends when the page in view no longer shows the footer being edited.

  在页眉页脚里打字，始终写进眼前这一处。在与上一节共用的页脚里插入页码，或关掉“链接到前一节”后，光标和编辑状态在同一步里换到本节自己的页脚，撤销一次一起复原。分开后的页脚显示本页的页码，不再一直是“1”；编辑页眉页脚时可以用键盘撤销。眼前的页面不再显示正在编辑的页脚时，会退出页脚编辑。

- The header and footer bar closes with a cross only. Its tooltip and accessible name still say "Close header (Esc)" or "Close footer (Esc)". `QuireHeaderFooterChromeMessages.close` is removed; use `closeLabel`.

  页眉页脚浮条只用叉号关闭，悬停提示和读屏名称仍是“关闭页眉（Esc）”“关闭页脚（Esc）”。`QuireHeaderFooterChromeMessages.close` 已移除，请使用 `closeLabel`。

- A Format shape panel sets a shape's or text box's fill, outline and shadow. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, patterns, outline width, dash, compound type and transparency, and the shadow's color, blur, distance and angle. All eleven standard dashes are kept when a document is saved, and drawn with the standard lengths.

  新增“形状格式”面板，可以设置形状和文本框的填充、轮廓和阴影。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，图案，轮廓的粗细、线型、复合类型和透明度，阴影的颜色、模糊、距离和角度。标准的 11 种线型保存后不再变成别的线型，虚线长度按标准绘制。

- Dragging an inline picture now moves it into the text where it is dropped, instead of recording a drag offset that left it in place.

  拖动嵌入型图片现在会把它移到松手处的文字中，不再原地不动却写进拖动偏移。

## 0.4.0

### Patch Changes

- `editor.commands.enter()` and `editor.commands.keyboardShortcut()` work on a mounted view again instead of throwing.

  挂载视图后，`editor.commands.enter()` 与 `editor.commands.keyboardShortcut()` 恢复正常执行，不再抛错。

- Clicking or dragging while an input method is composing now selects the text under the pointer, even when a shorter preview temporarily moves later text up a line.

  输入法组字时，单击或拖选会定位到指针下的文字。即使较短的预编辑内容让后面的文字临时上移，取消组字后选区也会保留在正确位置。

- Reuse paragraph measurements and page geometry across rendering passes. Editing a long paragraph with a known change position avoids rescanning its text. Selection highlights and drawing previews keep their layer order during partial updates.

  编辑器在多次渲染之间复用段落测量结果和页面几何信息。编辑长段落时，已知修改位置即可跳过额外的文本扫描。局部刷新时，选区高亮和绘图预览保持原有图层顺序。

- Double-clicking an object that is already selected now reaches plugin double-click handlers, so selected pictures open their preview and online videos play on double click.

  双击已选中的对象时，插件的双击处理现在能收到事件：选中的图片双击可打开预览，在线视频双击即可播放。

- The caret in vertical table cells is a horizontal bar as long as the font is tall and follows each character down the column, in Canvas and SVG, and carets in table cells span the font's caret height like body text.

  竖排表格单元格中的光标改为横条，长度等于字号对应的光标高度，并随字符沿列移动，Canvas 与 SVG 一致；表格单元格内的光标高度与正文一致，按字体计算。

- Clicks, the caret, selections and arrow keys in a vertical text box follow the turned text: a click lands on the character under the pointer, the caret lies across the column, and up and down move along the column.

  竖排文本框里的点击、光标、选区和方向键按转向后的文字计算：点击落在指针下的字上，光标横跨列宽，上下键沿列移动。

- The mouse pointer over vertical text is the lying I-beam (`vertical-text`), matching the caret there, in vertical sections, table cells and text boxes.

  鼠标停在竖排文字上时显示横放的 I 形指针（`vertical-text`），与该处光标方向一致，适用于竖排节、单元格和文本框。

- Text in vertical sections can now be edited where it appears: clicks land on the character under the pointer, the caret is a horizontal bar, selections highlight down the columns and across pages, the input method window follows the caret, and the arrow keys follow the columns (down and up move along a column, left and right move to the next or previous column).

  竖排节的文字现在可以在显示位置直接编辑：点击落在指针下的字上，光标是横条，选区沿列高亮并可跨列跨页，输入法候选窗跟随光标；方向键按列走，↓↑ 沿列移动，←→ 换到后一列或前一列。

- Tables in vertical sections stay horizontal as in Word: the table keeps its orientation at the start of the column where it stands, and the following columns start below it. Clicks, arrow keys and table handles work inside it, and clicks reach the full length of every vertical column.

  竖排节里的表格与 Word 一样保持横排：表格按原方向放在所在列的起点，后续各列从表格下方开始排。表格内可以点击、用方向键移动并显示表格操作手柄；竖排列的整列长度都能点中。

- Classic, the slide editor and qo now project letter outlines through WordArt envelopes and fit multiple rows together. Both editors offer all 40 transforms. Classic keeps unwrapped arches on one line and temporarily straightens the active text box so selection and typing follow the visible text.

  Classic、演示编辑器和 qo 现在按字形轮廓绘制艺术字，并统一适配多行变形。两个编辑器都可以选择 40 种变形。Classic 对不换行的拱形文字保留自然行宽，进入编辑时临时展平当前文本框，让选区和输入位置贴合文字。

## 0.3.3

### Patch Changes

- Companion canvases such as page thumbnails can reuse the mounted editor’s image resolver when painting the current page-stack frame.

  缩略图等关联画布绘制当前页栈时，可以复用编辑器已经挂载的图片解析器。

- Shapes draw gradient and pattern fills, double and triple outlines and outer shadows as Word does, in both Canvas and SVG, and keep them through DOCX import and export. The shape toolbar's new Shape effects menu switches between solid, gradient and pattern fills, picks a gradient direction or pattern, sets single, double or triple lines and turns the shadow on or off.

  形状按 Word 的方式绘制渐变填充、图案填充、双线和三线边框以及外部阴影，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。形状工具栏新增“形状效果”菜单，可以切换纯色、渐变、图案填充，选择渐变方向或图案，设置单线、双线、三线，以及打开或关闭阴影。

## 0.3.2

### Patch Changes

- Floating pictures and shapes placed by alignment can now be dragged with any wrapping style; the drop keeps the same reference and stores the new offset. Switching between moving with text and fixing on the page rebases both axes without moving the object, DOCX export no longer fails for a page-placed object set to move with text, and a new More Layout Options dialog edits the horizontal and vertical reference and offset.

  按对齐方式定位的浮动图片与形状在任何环绕方式下都能拖动，放手后保留原定位基准并写入新偏移。切换“随文字移动”与“固定在页面上”时两个方向都换算基准、位置不变；按页面定位的对象改为随文字移动后导出 DOCX 不再失败；新增“其他布局选项”对话框，可修改水平、垂直定位基准与偏移。

- Editing a header or footer now stays active while you use the ribbon, context menu or dialogs, so you can insert Page and NumPages fields to build "Page X of Y" or change the header's paragraph border; a single click places the caret in a header table cell. The Page Number panel applies the number format, start value and chapter number to the edited section as soon as they change, and export writes them to `w:pgNumType`.

  编辑页眉页脚时使用功能区、右键菜单或对话框不再退出编辑，可以插入“当前页码/总页数”域做出“第 X 页 共 Y 页”，也能修改页眉段落边框；单击即可把光标放进页眉表格单元格。“页码”面板改编号格式、起始页码和章节号后立即作用于正在编辑的节，导出时写入 `w:pgNumType`。

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- A click on text that lies over a picture or shape behind the text now places the caret in the text instead of selecting the drawing, as in Word; the drawing is still selected where no text covers it. Dragging a text selection across such a drawing keeps selecting text.

  压在“衬于文字下方”图片或形状上的文字，点击时定位到文字而不是选中图形，与 Word 一致；没有文字的地方仍可选中图形。拖选文字经过这类图形时也继续选择文字。

- The canvas caret now takes the color of the text it sits in, so it stays visible in light text on dark text boxes, shaded cells and paragraphs. Text without its own color keeps the default caret color.

  画布光标改为跟随所在文字的颜色，在深色文本框、深色底纹单元格和段落里的浅色文字中也能看清。没有单独设置颜色的文字仍用默认光标色。

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- Keep the selected shape's toolbar clickable beside the block handle in Classic. Paste a copied shape next to the selected one, with its own editable text and a single undo step.

  Classic 选中形状时，工具栏和左侧块手柄各自保持可操作。粘贴会在所选形状旁生成带独立可编辑文字的副本，并可一次撤销。

- Classic shows a placeholder page in the workspace while the document waits for its first layout, both when the page opens and while switching between Canvas and SVG, instead of an empty grey area. Switching to SVG no longer reflows the whole document twice afterwards, so the page responds right after the switch: SVG text measurement skips the inline-object placeholder character and keeps a cache as large as Canvas. Dragging or resizing a drawing in SVG keeps its image in the preview. `@quirekit/renderer` exports `QuireBrowserTextMetricsCache`.

  Classic 在文档等待第一次排版时，于工作区显示一张页面骨架，打开页面和在 Canvas 与 SVG 之间切换时都是如此，不再是一片空白的灰色区域。切换到 SVG 后不再紧接着整篇重排两次，切换完成即可正常操作：SVG 测宽跳过行内对象的占位字符，测宽缓存与 Canvas 一样大。在 SVG 下拖动或缩放绘图对象时，预览中的图片不再消失。`@quirekit/renderer` 导出 `QuireBrowserTextMetricsCache`。

- The selected-object toolbar folds inside the object's top edge when there is no room above it, so objects at the top of the first page no longer leave it hidden under the ruler.

  选中对象的工具栏在上方放不下时折叠到对象内部，贴着上边缘显示，首页顶部的对象不会再把工具栏藏到标尺下面。

- Importing a document no longer shows it in fallback fonts first and then reflows it. Import services can await `context.prepareDocument(document)` before committing; Classic uses it to load the web-font faces covering the document's text, within three seconds, so the first layout already measures with the final fonts. Views now relayout on a font `loadingdone` only when new faces actually finished loading, and `refreshFontMetrics({ relayout: false })` resets measurements without scheduling a relayout.

  导入文档时不再先用替代字体显示、再整篇重排。导入服务可以在提交前等待 `context.prepareDocument(document)`；Classic 借此在三秒内加载覆盖文档文字的网页字体，首次排版就用最终字体测量。视图收到字体 `loadingdone` 时，只有确实有新字体加载完成才重排；`refreshFontMetrics({ relayout: false })` 只重置测量、不安排重排。

- Selected pictures, shapes and text boxes share the editors' selection look: a thin outline in the theme colour, round white handles ringed in it, and a round rotate button with an arrow above the frame that turns the object freely. Object toolbars open above the rotate button so it stays within reach. Hosts colour the button through the new `buttonStrokeStyle` and `buttonIconStrokeStyle` object-selection roles, and chrome that opens above a drawing keeps clear of it with `quireDrawingRotationButtonReach` or a target's `controlClearance`.

  选中的图片、形状和文本框改用各编辑器统一的选中样式：主题色细边框、主题色描边的白色圆形手柄，以及框上方带箭头的圆形旋转按钮，可自由旋转对象。对象工具栏改在旋转按钮上方弹出，不再挡住按钮。宿主可通过新增的 `buttonStrokeStyle` 与 `buttonIconStrokeStyle` 选中颜色角色设置按钮颜色；在绘图上方弹出的界面可用 `quireDrawingRotationButtonReach` 或对象目标的 `controlClearance` 让开按钮。

- Only page placeholders in or next to the viewport show a loading indicator. A long document used to animate one spinner per page on every frame, typing or idle. In a 341-page document a keystroke now costs about 37 ms of main-thread time in Chromium instead of 49–55 ms, and in Safari the idle page no longer keeps the window server compositing hundreds of animations.

  只有视口内及其附近的页面占位显示加载指示。此前长文档里每一页都有一个一直在转的加载指示，打字和空闲时每一帧都要为它们付出开销。341 页的文档里，Chromium 中一次按键的主线程耗时由 49–55 ms 降到约 37 ms；Safari 中空闲的页面不再让窗口服务持续合成几百个动画。

- Wrap overwide auto-fitting text boxes at the containing flow width and position their contextual toolbar using the visible page bounds. Preserve editable lines and physical page sizes when exporting positioned OFD text to DOCX.

  超宽自动贴合文本框按所属正文宽度换行，工具条根据页内可见范围定位。OFD 定位文字导出 DOCX 时保留可编辑的源换行和物理纸张尺寸。

- Opening a page with Classic no longer shows the document in substitute fonts and then reflows it. The editor loads the web fonts the initial document needs before its first layout, so the page appears once in its final fonts. Views accept `deferInitialRender` and expose `releaseInitialRender()` and `initialRenderPending`; geometry queries made before the release lay the document out at once. Fonts that load later only trigger a relayout when they belong to a family the layout has measured, so interface font previews no longer reflow the document. `@quirekit/renderer` exports `readQuireNormalLineHeightSamples` for hosts that preload fonts.

  打开 Classic 页面时，不再先用替代字体显示文档、再整篇重排。编辑器在第一次排版前加载初始文档需要的网页字体，页面直接以最终字体出现一次。视图新增 `deferInitialRender` 选项以及 `releaseInitialRender()` 与 `initialRenderPending`；解除前的几何查询会立即完成排版。之后才加载的字体只有属于排版测量过的字体家族时才触发重排，界面里的字体预览不再让文档重排。`@quirekit/renderer` 导出 `readQuireNormalLineHeightSamples`，供预加载字体的宿主使用。

- The SVG view now decodes images only for the pages it has mounted, as the Canvas view does. Opening or switching to SVG no longer decodes every image in the document at once; pictures on other pages show a loading placeholder until their page scrolls into the mounted window.

  SVG 视图与 Canvas 一样，只为已挂载的页面解码图片。打开或切换到 SVG 时不再一次解码整篇文档的图片，其他页面的图片在该页滚入挂载范围前显示加载占位。

- Table gridline guides no longer rebuild border paint for every page of a long table after each edit. Chrome reuses the paint model the display list already resolved, and unchanged page fragments keep their model across edits.

  长表格编辑后，表格虚框不再为每一页重算边框绘制。虚框直接使用显示列表已算好的绘制模型，未变化的页片段在编辑之间沿用原模型。

- Hovering a phonetic guide, an inline equation or a field result now shows the text cursor instead of the move cursor. Pictures and shapes keep the move cursor.

  鼠标悬停在拼音指南、行内公式或域结果上时显示文字光标，不再显示移动光标；图片和形状仍显示移动光标。

- Pictures whose content cannot be displayed now show a designed placeholder that states the reason — the image file is missing, its format is not supported, or it could not be read — in the interface language, instead of a gray "preserved object" box. Imported Word pictures keep their size, position and description; images that fail to load at run time use the same placeholder, and PDF export draws it without a caption. Image commands gain an optional `unavailable` reason, and hosts can supply their own captions through `unavailableImageCopy`.

  无法显示内容的图片现在显示专门设计的默认图，并按界面语言说明原因：图片资源缺失、图片格式不受支持或图片无法读取，不再是写着“已保留的对象”的灰框。导入的 Word 图片保留原尺寸、位置与描述；运行时加载失败的图片使用同一默认图，PDF 导出画不带文字的默认图。图片命令新增可选的 `unavailable` 原因，宿主可通过 `unavailableImageCopy` 提供自己的文案。

## 0.0.3

## 0.0.2

### Patch Changes

- While an IME composition or presentation overlay is shown, `coordsAtPos` and `posAtCoords` now take and return positions of the committed document, so collaborator carets and other anchors after the composition no longer drift by the length of the preedit text. Frames expose the mapping as `canonicalPositionMapping`.

  输入法组字或展示覆盖层显示期间，`coordsAtPos` 与 `posAtCoords` 按已提交文档的位置收发，协作者光标等位于组字之后的锚点不再偏移预编辑文字的长度。帧通过 `canonicalPositionMapping` 提供这份位置映射。

- Coalesce passive element resize notifications through the existing render frame queue to avoid ResizeObserver feedback errors in WebKit. Keep window resize and explicit refresh synchronous. Restore read-only selection focus for semantic copy, retain editing guards, and prevent Backspace from navigating browser history.

  被动元素尺寸通知通过现有渲染帧队列合并，避免 WebKit 的 ResizeObserver 反馈循环错误；窗口尺寸变化与显式刷新仍同步处理。恢复只读选区的焦点以支持语义复制，保留编辑门禁，并阻止退格键触发浏览器历史导航。

- While an IME composition is open, the preedit text now moves with the caret when another transaction changes the document, such as a collaborator typing earlier in the same paragraph, instead of staying at its old position until the next keystroke.

  输入法组字期间，如果其他事务改动了文档（例如协作者在同一段前面输入），预编辑文字会跟随光标移动，不再停留在旧位置直到下一次按键。

- Arrow keys now step over an atomic inline node that holds text, such as a phonetic guide, in one press instead of placing the caret inside it, so typed and IME text lands beside the guide rather than becoming part of its base text. After a pointer-selected object is left with the arrow keys, typing at the new caret is no longer blocked.

  方向键现在一次越过带文字内容的原子内联节点（如拼音指南），不再把光标放进节点内部，因此键入和输入法文字会落在拼音旁边，而不是并入它的底字。用方向键离开点选的对象后，在新光标处输入也不再被拦截。

- Mounted views add an optional `getStructuredRangeRects(range, sourceDocument)` query that returns the client boxes of the table cells inside a range, so a remote cell selection can be drawn as whole cells like the local one.

  挂载视图新增可选查询 `getStructuredRangeRects(range, sourceDocument)`，返回范围内各表格单元格在页面中的框，协作者的单元格选区因此能像本地一样画成整格底色。

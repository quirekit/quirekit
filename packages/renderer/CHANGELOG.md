# @quirekit/renderer

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Classic now preserves the DOCX setting for underlining trailing spaces. Visible underlined blanks fit within the line when text is right-aligned, centered or justified. Turning off trailing underlines keeps the spaces editable.

  Classic 现在会保留 DOCX 的行尾空格下划线设置。右对齐、居中和两端对齐时，可见的填空线会计入行宽。关闭行尾下划线后，空格仍可编辑。

## 0.5.0

### Patch Changes

- Thick-thin and thin-thick outlines of shapes have one thick and one thin line, with the thick one outside or inside as in Word, on the page and in PDF and OFD files.

  形状的“由粗到细”和“由细到粗”轮廓按 Word 画成一粗一细两条线，粗线分别在外侧和内侧，页面、PDF 和 OFD 一致。

- PDF and OFD export draw the gradients, patterns, shadows and compound outlines of shapes, and the gradients, outlines and shadows of WordArt text. Hollow text no longer disappears. The text stays selectable and searchable.

  导出 PDF 和 OFD 时，形状的渐变、图案、阴影和双线、三线轮廓，以及艺术字的渐变、轮廓和阴影都会画出来，空心字不再消失；文字仍可选中和搜索。

- Fields now show a light gray on screen: under the pointer, one step darker while the caret or selection is inside, or always. Choose When selected, Always or Never in View → Field shading; the choice is kept per browser, and the shading is never printed, exported, saved, undone or shared with collaborators.

  域现在会在屏幕上显示浅灰底纹：鼠标移到域上时出现，光标或选区在域里时深一档，也可设为始终显示。在“视图 → 域底纹”中可选“选中时显示”“始终显示”或“不显示”，选择按浏览器保存；底纹不会打印、导出、保存，也不进撤销，不发给协作者。

- Give formulas the line height Word gives them. In documents with a line grid, lines with fractions or radicals no longer come out one grid line short, so the following text and page breaks stay where Word puts them.

  公式按 Word 的办法占行高。文档有行网格时，含分式或根式的行不再少占一格，后面的内容和分页与 Word 一致。

- Add `@quirekit/numbering`, the rules of numbered, bulleted and task lists shared by the Classic and OFD editors: number formats, counting, markers, marker layout and built-in presets. Numbers in documents do not change. `formatNumber` and `NumberFormat` replace `formatTextCounter` and `TextCounterFormat` of `@quirekit/renderer/text-counters`, which is removed, and `formatWordNumberingCounter` and `WordNumberingCounterFormat` of `@quirekit/classic-numbering-model`.

  新增 `@quirekit/numbering`：Classic 与 OFD 编辑器共用的有序编号、项目符号和任务列表规则，包括数字格式、计数、编号文字、编号位置和内置预设。文档里的编号不变。`formatNumber` 与 `NumberFormat` 取代 `@quirekit/renderer/text-counters` 的 `formatTextCounter` 与 `TextCounterFormat`（该入口已移除），也取代 `@quirekit/classic-numbering-model` 的 `formatWordNumberingCounter` 与 `WordNumberingCounterFormat`。

- Apply multiple and at-least line spacing to OFD text on a document grid, as Word and the Classic editor do. A 1.5-line paragraph on a grid used to be laid out as single-spaced when it was edited.

  OFD 文字对齐文档网格时，倍数行距与最小值行距按 Word 和 Classic 的方式生效。原来网格上的 1.5 倍行距段落一编辑就变成单倍。

- In a paragraph with a hanging indent, a tab on the first line now stops at the indent even when a later tab stop is set, so the first line lines up with the lines below it as in Word.

  悬挂缩进的段落中，即使后面另设了制表位，首行的制表符也先停在缩进处，首行与后续各行像 Word 一样左对齐。

- WordArt fill, outline and shadow are set in the Text panel. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, outline width, dash and transparency, and the shadow's color, blur, distance and angle. Rectangular and path gradients are drawn as such instead of as radial ones.

  艺术字的填充、轮廓和阴影在“文本”面板设置。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，轮廓的粗细、线型和透明度，阴影的颜色、模糊、距离和角度。矩形和路径渐变按各自的样子绘制，不再画成径向渐变。

- Letters are kerned only where the document turns kerning on, adjacent full-width punctuation is squeezed only in kerned text, a line gives up at most 0.59 of a character to keep its last mark, and spaces beside Chinese text are half a character wide when the document balances full-width and half-width characters. Line breaks in imported Word documents move accordingly.

  只有文档开启了字距调整的文字才调整西文字距、挤压相邻全角标点；一行最多让出 0.59 个字宽来收进行末标点；文档开启“平衡全角半角字符宽度”时，中文旁的空格为半个汉字宽。导入的 Word 文档换行位置随之变化。

- Lines in Word documents are as tall as in Word, and text sits at Word's height in them: Western line heights are no longer rounded to whole pixels, the extra space of multiple line spacing goes below the text and that of a minimum above it, only the lines of a paragraph that hold larger text take more grid lines, and documents that leave out the fonts' line gap are laid out without it.

  Word 文档的行高和文字在行里的高低与 Word 一致：西文行高不再取整到像素；倍数行距多出的空间放在字下，最小值行距多出的空间放在字上；有行网格时，一段里只有含大字的那几行多占格；文档设置“行高不含行间空隙”时按该设置排版。

## 0.4.0

### Patch Changes

- Classic keeps text with a shared DOCX width on one line across formatting changes, including compressed headings with extra spacing after the last character. Changing the character scale releases the shared width and applies the new percentage to the selection. Undo restores the original width.

  Classic 导入 DOCX 时，同一组“调整宽度”的文字会整组排版，即使字距或颜色不同，压缩标题的末字也不会单独换行。手动修改字符缩放时会解除该组定宽，只改变选中文字的比例。撤销可恢复原来的定宽。

- Documents whose font names are not plain identifiers, such as the `仿宋_GB2312;仿宋` lists LibreOffice writes, now open and lay out instead of failing with "Could not resolve … as a font"; text and list numbers in such fonts keep their font size and weight.

  字体名不是普通标识符的文档（例如 LibreOffice 写出的“仿宋\_GB2312;仿宋”）现在可以正常打开和排版，不再报“Could not resolve … as a font”；使用这类字体的正文和列表编号也保留字号与粗细。

- On a document line grid with multiple line spacing, a line made taller by an inline picture or other tall content now takes whole grid pitches, as in Word, so the lines after it, and the columns of vertical text, sit where Word puts them.

  在设置了行网格且使用倍数行距的文档中，被行内图片等高内容撑高的行与 Word 一样取整数个网格行距，其后的行以及竖排正文的各列都与 Word 位置一致。

- Pictures that carry a Word online video now show a play button over their poster in both Canvas and SVG views.

  带 Word 在线视频的图片现在会在封面上显示播放键，Canvas 与 SVG 渲染一致。

- Word documents now keep the first paragraph's space before at the top of the document and of each new section, fit a body line at the page end by its text so multiple line spacing may run into the bottom margin, and size lines as Word does: spaces and the paragraph mark no longer enlarge a line with text, and an image-only line ends at the image's bottom. Headers holding only a picture no longer push the body down, and pages break where Word breaks them.

  Word 文档的文档开头和每节开头首段保留段前距；正文行在页尾按文字底判断能否放下，多倍行距的额外空白可以伸进下边距；行高按 Word 计算：有文字的行不再被空格和段落标记撑高，只有图片的行在图片底部结束。只有图片的页眉不再把正文往下推，分页位置与 Word 一致。

- Right-aligned and centred lines in Word documents no longer count the spaces at their end, as in Word, so text followed by a run of spaces stays against the right margin or in the centre instead of being pushed inwards.

  Word 文档中右对齐和居中的行与 Word 一样不再计入行尾空格，后面跟着一串空格的文字会贴着右边界或保持居中，不再被推向中间。

- Classic, the slide editor and qo now preserve transparent intersections in warped WordArt by filling overlapping outlines together within each line and paint style. Canvas, SVG, PDF and OFD retain the same even-odd fill rule.

  Classic、演示编辑器和 qo 现在会一同填充同一行内样式一致且相交的艺术字轮廓，让交叉处透出背景。Canvas、SVG、PDF 和 OFD 均保留对应的奇偶填充规则。

## 0.3.3

### Patch Changes

- Filled rectangles such as table cell shading are aligned to device pixels in Canvas and SVG, so adjacent shaded cells no longer show thin pale seams between them.

  Canvas 与 SVG 中，表格单元格底纹等填充矩形按设备像素对齐，相邻底纹之间不再露出浅色细缝。

- Shadow, outline, engrave and emboss text effects are now drawn as Word draws them: a light grey shadow, a hollow face with a hairline, and engraved or embossed text over a grey copy with a black edge. SVG output draws a differently colored text stroke over its fill, as Canvas does.

  阴影、空心、阴文、阳文文字效果现在按 Word 的画法显示：浅灰阴影、细线勾边的空心字，以及带灰色副本和黑边的阴文、阳文。SVG 输出中与填充异色的文字描边画在填充之上，与 Canvas 一致。

- On a document line grid, a line made taller by a formula or an inline picture now keeps its content centred in the grown line, as Word does, instead of leaving all the extra space below. Fractions inside superscripts and subscripts of Word formulas are drawn at the script size instead of one size smaller.

  在文档行网格上，被公式或行内图片撑高的行现在与 Word 一样让内容在行内垂直居中，不再把多出的空间全部留在下方。Word 公式上下标中的分式按上标字号显示，不再小一级。

- Expose the existing Unicode bidirectional ordering helpers so PDF selection can use the same text direction rules as the renderer.

  公开现有的 Unicode 双向排序方法，让 PDF 选区复用渲染器的文字方向规则。

- Right-to-left paragraphs order mixed Arabic, English and numbers as Word does, with the closing period at the left end, in both Canvas and SVG. Right-to-left tables (w:bidiVisual) put the first column on the right, and Table settings › Layout gains a Table direction option.

  从右到左段落中阿拉伯文、英文与数字的混排顺序与 Word 一致，句末标点落在行的左端，Canvas 与 SVG 相同。从右到左表格（w:bidiVisual）的第一列排在最右侧，“表格设置 › 布局”新增“表格方向”。

- Shapes draw gradient and pattern fills, double and triple outlines and outer shadows as Word does, in both Canvas and SVG, and keep them through DOCX import and export. The shape toolbar's new Shape effects menu switches between solid, gradient and pattern fills, picks a gradient direction or pattern, sets single, double or triple lines and turns the shadow on or off.

  形状按 Word 的方式绘制渐变填充、图案填充、双线和三线边框以及外部阴影，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。形状工具栏新增“形状效果”菜单，可以切换纯色、渐变、图案填充，选择渐变方向或图案，设置单线、双线、三线，以及打开或关闭阴影。

- Table cells with Word stripe or cross shading patterns now show the pattern in both Canvas and SVG rendering instead of a flat color, and the table settings cell tab lets you pick a shading pattern and its color.

  表格单元格的 Word 横线、竖线、斜线与网格底纹图案现在在 Canvas 与 SVG 渲染下都按图案显示，不再平涂成单色；表格设置的单元格页可以选择底纹图案及其颜色。

- Text draws Word's text fill, text outline and text shadow effects, including gradient and hollow WordArt text, in both Canvas and SVG, and keeps them through DOCX import and export. The text panel's new WordArt effects section sets the fill, outline and shadow of the selected text.

  文字按 Word 的方式绘制文本填充、文本轮廓和文字阴影效果，包括渐变艺术字和空心字，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。文字面板新增“艺术字效果”分组，可以设置所选文字的填充、轮廓和阴影。

## 0.3.2

### Patch Changes

- Adjacent full-width punctuation in Word documents is now compressed as Word does: a stop or closing bracket followed by another mark, such as "。」" or "》（", keeps only one full-width blank between them, and two opening brackets in a row are tightened the same way.

  Word 文档中相邻的全角标点现在按 Word 的方式挤压：句读或后括号后面紧跟另一个标点（如“。」”“》（”）时两者之间只留一个全角空白，连续的前括号也同样收紧。

- Decimal tab stops now line up numbers on their decimal point, with whole numbers ending at the stop, and middle-dot tab leaders are drawn, as in Word. Paragraphs with these tabs previously ignored all of their tab stops.

  小数点对齐制表位现在按小数点对齐数字，没有小数点的整数末尾对齐到制表位；中点前导符也会绘制，与 Word 一致。此前带这两种设置的段落会忽略全部制表位。

- Distributed paragraphs now spread space only at spaces and between adjacent East Asian characters, keeping Latin words and numbers whole as Word does; a line with no such place still spreads character by character.

  分散对齐段落只在空格与相邻东亚字符之间分配宽度，英文单词与数字保持整体，与 Word 一致；一行没有这类位置时仍逐字分配。

- Bold text in a font without a bold face, such as SimSun, now takes the extra width Word gives synthesized bold: each character advances 1/51 of the font size further, so bold runs wrap where they do in Word. Fonts with a real bold face are unchanged.

  宋体等没有粗体字形的字体加粗时，按 Word 合成粗体的方式略微加宽：每个字多前进字号的 1/51，加粗文字的换行位置与 Word 一致；有粗体字形的字体不变。

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Canvas text now draws a visible bold for fonts that have no bold face, such as SimSun, FangSong and KaiTi. When the browser's own bold adds almost no weight at the painted size, the text is outlined in its own color, matching how Word emboldens these fonts.

  画布绘制宋体、仿宋、楷体等没有粗体字形的字体时，加粗现在清晰可见。浏览器自带的粗体在当前字号几乎看不出差别时，会为文字补画同色描边，效果与 Word 一致。

- Honor Word's trailing-space wrapping setting and fit Chinese punctuation on tight lines in Classic and its fixed-layout exports. Show the configured page margins when a header or footer occupies part of the text area.

  Classic 和固定版式导出遵循 Word 的行尾空格换行设置，在行宽不足时压缩中文标点空白。页眉或页脚占用正文空间时，编辑器角标显示文档设置的页边距。

- Editable OFD exports now write Classic's heading-based table of contents as the OFD editor's own, with each entry linking to a bookmark on its heading. A page number after a right-aligned tab stop placed exactly on the right margin, as in every table of contents Classic inserts, no longer wraps to the next line. Links in OFD editor contents entries keep the entry's own typography instead of turning blue and underlined when edited.

  可编辑 OFD 导出现在把 Classic 由标题生成的目录写成 OFD 编辑器自己的目录，每个条目链接到标题上的书签。右对齐制表位恰好在右边距时（Classic 插入的目录都是这样），后面的页码不再被挤到下一行。OFD 编辑器里目录条目的链接保持条目本身的样式，编辑时不再变成蓝色下划线。

- A picture wider than the text column no longer produces dozens of blank pages when a wrapped floating object is nearby. Rows that no floating object narrows now accept the oversized picture, so it overflows its line the way it does without wrapping.

  比正文栏更宽的图片附近有环绕浮动对象时，不再产生几十张空白页。没有被浮动对象收窄的行现在可以放下这张超宽图片，与没有环绕时一样溢出当前行。

- Classic shows a placeholder page in the workspace while the document waits for its first layout, both when the page opens and while switching between Canvas and SVG, instead of an empty grey area. Switching to SVG no longer reflows the whole document twice afterwards, so the page responds right after the switch: SVG text measurement skips the inline-object placeholder character and keeps a cache as large as Canvas. Dragging or resizing a drawing in SVG keeps its image in the preview. `@quirekit/renderer` exports `QuireBrowserTextMetricsCache`.

  Classic 在文档等待第一次排版时，于工作区显示一张页面骨架，打开页面和在 Canvas 与 SVG 之间切换时都是如此，不再是一片空白的灰色区域。切换到 SVG 后不再紧接着整篇重排两次，切换完成即可正常操作：SVG 测宽跳过行内对象的占位字符，测宽缓存与 Canvas 一样大。在 SVG 下拖动或缩放绘图对象时，预览中的图片不再消失。`@quirekit/renderer` 导出 `QuireBrowserTextMetricsCache`。

- Share popover sizing between Classic and the OFD editor. `EditorListPresetGallery` gains a `width` option (`compact` by default, `wide` for document toolbars) and the underline gallery ships the `qk-editor-underline-popup` surface width, replacing Classic-only rules. Word's highlighter palette moves to `@quirekit/renderer/text-decoration` and is re-exported unchanged by `@quirekit/extension-text-style`; the OFD editor exposes it as `ofdHighlightPaletteRows`.

  Classic 与 OFD 编辑器共用弹层尺寸。`EditorListPresetGallery` 新增 `width` 选项（默认 `compact`，文档工具栏用 `wide`），下划线图库提供 `qk-editor-underline-popup` 弹层宽度，取代仅 Classic 使用的样式规则。Word 荧光笔调色板移入 `@quirekit/renderer/text-decoration`，`@quirekit/extension-text-style` 原样再导出；OFD 编辑器以 `ofdHighlightPaletteRows` 提供。

- Text without spaces no longer breaks at punctuation or non-ASCII letters. Strings such as "99.99%", "x@y.com", "e.g." and "résumé" now move to the next line whole, as in Word; East Asian text still breaks between characters, and a hyphen still allows a break after it. Table auto-fit widths use the same rule.

  不含空格的西文串不再在标点或非 ASCII 字母处断开。“99.99%”“x@y.com”“e.g.”“résumé”这类串会整体移到下一行，与 Word 一致；中日韩文字仍可在字间断行，连字符后仍可断。表格自动列宽也按同一规则计算。

- Add Change Case to the OFD editor with Classic's seven modes. The selection, or the word at the caret, is rewritten with whole-paragraph word and sentence context; direct character formats, paragraph identities and the selection direction survive length-changing mappings, and cross-object ranges commit atomically as one undo step. The conversion now lives in the editor-neutral `@quirekit/renderer/text-case` entry, which `@quirekit/extensions` re-exports unchanged.

  为 OFD 编辑器新增与 Classic 相同七种模式的“更改大小写”。选区或光标所在单词按整段的词首与句首上下文改写；即使映射改变文字长度，也保留直接字符格式、段落身份与选区方向；跨对象范围原子提交并只占一步撤销。转换算法移入不依赖编辑器的 `@quirekit/renderer/text-case` 入口，`@quirekit/extensions` 原样再导出。

- Expose a backend-independent text-spacing entry and reuse it for OFD paragraph justification and distribution. Keep native glyph positions, carets, selection, and round trips consistent; reuse font measurements when only paragraph geometry changes. Report mixed paragraph alignment explicitly and keep the current metadata version when inserting tables.

  公开独立的字间位置分配入口，供 OFD 段落两端与分散对齐复用。保持原生字形位置、光标、选区和保存重开一致，并在仅修改段落几何时复用字体度量。明确回显混合段落对齐，插入表格时保留当前元数据版本。

- Support all of Classic's underline styles in OFD text. Dotted, dashed, dot-dash and wavy underlines compile to standard stroked PathObjects with native dash patterns or Bézier curves, merging contiguous pieces of one line and pen into a single path, while solid styles keep their filled rectangles. Underline geometry now comes from the shared `@quirekit/renderer/text-decoration` entry, which Classic rendering also uses without visual change.

  OFD 文字支持 Classic 的全部下划线线型。点线、虚线、点划线和波浪线编译为带原生虚线模式或贝塞尔曲线的标准描边 PathObject，同一行同一画笔的连续片段合并为一个路径；实线类仍为填充矩形。下划线几何改由共享入口 `@quirekit/renderer/text-decoration` 提供，Classic 渲染同样使用且外观不变。

- Add independent Chinese and Western font authoring with layered script slots, actual font measurement, caret geometry and native OFD resource round trips. Share the existing Unicode font-slot classifier through a renderer-neutral entry while retaining Classic classification behavior.

  增加独立中文与西文字体编辑，支持分层字体槽、实际字体度量、光标几何及原生 OFD 资源往返。通过中性 renderer 入口复用已有 Unicode 字体槽分类器，保持 Classic 原有分类行为。

- OFD preview and PDF export share text positioning. PDF export preserves searchable invoice text with embedded, local or substitute fonts, draws explicit glyph mappings with their original Unicode, and retains physical stroke widths and joins. The editor groups repeated export differences by page and cause.

  OFD 预览与 PDF 导出共用文字定位。导出可通过内嵌、本机或替代字体保留发票原文和搜索能力，按指定字形重绘并保留其 Unicode 映射，正确输出物理线宽和连接样式。编辑器按页和具体原因合并重复的导出差异提示。

- Add `@quirekit/renderer/text-line-box`, the Word line-box rule shared by Classic and other editors (`resolveTextLineBox`, `resolveTextFontLineExtents`), and `EditorLineSpacingList` with `editorLineSpacingMultiples` and `editorLineSpacingShortcuts` in `@quirekit/editor-ui`, the Classic line-spacing menu for editors that do not use ProseMirror.

  新增 `@quirekit/renderer/text-line-box`，即 Classic 与其他编辑器共用的 Word 行盒规则（`resolveTextLineBox`、`resolveTextFontLineExtents`）；`@quirekit/editor-ui` 新增 `EditorLineSpacingList` 及 `editorLineSpacingMultiples`、`editorLineSpacingShortcuts`，供不使用 ProseMirror 的编辑器复用 Classic 行距菜单。

- Move numbering counter formatting into the editor-neutral `@quirekit/renderer/text-counters` entry as `formatTextCounter`. `@quirekit/classic-numbering-model` re-exports it as `formatWordNumberingCounter` with unchanged behaviour, so Classic and the OFD editor share one implementation of decimal, letter, Roman, East Asian and language-aware counters.

  把编号计数格式化移入不依赖编辑器的 `@quirekit/renderer/text-counters` 入口，名为 `formatTextCounter`。`@quirekit/classic-numbering-model` 以 `formatWordNumberingCounter` 原样再导出，行为不变，Classic 与 OFD 编辑器共用同一套十进制、字母、罗马、东亚及语言相关计数实现。

- Opening a page with Classic no longer shows the document in substitute fonts and then reflows it. The editor loads the web fonts the initial document needs before its first layout, so the page appears once in its final fonts. Views accept `deferInitialRender` and expose `releaseInitialRender()` and `initialRenderPending`; geometry queries made before the release lay the document out at once. Fonts that load later only trigger a relayout when they belong to a family the layout has measured, so interface font previews no longer reflow the document. `@quirekit/renderer` exports `readQuireNormalLineHeightSamples` for hosts that preload fonts.

  打开 Classic 页面时，不再先用替代字体显示文档、再整篇重排。编辑器在第一次排版前加载初始文档需要的网页字体，页面直接以最终字体出现一次。视图新增 `deferInitialRender` 选项以及 `releaseInitialRender()` 与 `initialRenderPending`；解除前的几何查询会立即完成排版。之后才加载的字体只有属于排版测量过的字体家族时才触发重排，界面里的字体预览不再让文档重排。`@quirekit/renderer` 导出 `readQuireNormalLineHeightSamples`，供预加载字体的宿主使用。

- Exports now embolden bold text in families without a bold face the same way as the editor. `serializeSvgDisplayListToSvg` accepts `syntheticBold` and then outlines such text as Word does. PDF plans accept `syntheticBoldLineWidth`, applied by every PDF text path; Classic PDF export passes Word's outline (0.12pt plus 1/50 of the size), and the default widths are unchanged for other callers. With style synthesis on, PDF font selection now keeps the requested family and synthesizes its missing bold instead of switching to a later substitute's bold face, so bold FangSong no longer turns into another typeface in Classic PDFs. `@quirekit/renderer` exports `resolveQuireSyntheticBold` and `resolveQuireSyntheticBoldLineWidth`.

  导出时，没有粗体字形的字体加粗与编辑器中一致。`serializeSvgDisplayListToSvg` 新增 `syntheticBold` 选项，提供后按 Word 的方式为这类文字描边合成粗体。PDF 计划新增 `syntheticBoldLineWidth`，所有 PDF 文字路径都按它取描边宽度；Classic 的 PDF 导出传入 Word 的描边量（0.12 磅加字号的 1/50），其他调用方的默认宽度不变。开启样式合成时，PDF 选字体会保留所请求的字体家族并合成其缺少的粗体，不再换成后面某个替代字体的真粗体，Classic 导出的 PDF 中加粗仿宋不再变成另一种字体。`@quirekit/renderer` 导出 `resolveQuireSyntheticBold` 与 `resolveQuireSyntheticBoldLineWidth`。

- Bold text in families without a bold face, such as SimSun and FangSong, is now emboldened as Word does in both Canvas and SVG: the text is painted at regular weight with a same-color outline of 0.12pt plus 1/50 of the font size, measured from Word's PDF output. It no longer stacks an outline on the browser's own synthetic bold, which made such text about twice as heavy, and it no longer depends on the browser's synthesis, which is barely visible on standard screens and heavier than Word at large sizes on high-density screens. Families with a designed bold face are unchanged.

  宋体、仿宋等没有粗体字形的字体，加粗时在 Canvas 与 SVG 下都按 Word 的方式合成：以常规字重绘制，并加与文字同色、宽度为 0.12 磅加字号 1/50 的描边，这一数值取自 Word 导出的 PDF。不再在浏览器自身的合成粗体上叠加描边（此前约粗一倍），也不再依赖浏览器的合成粗体（普通屏幕上几乎看不出，高分屏大字号下又比 Word 粗）。带真粗体字形的字体不受影响。

- Pictures whose content cannot be displayed now show a designed placeholder that states the reason — the image file is missing, its format is not supported, or it could not be read — in the interface language, instead of a gray "preserved object" box. Imported Word pictures keep their size, position and description; images that fail to load at run time use the same placeholder, and PDF export draws it without a caption. Image commands gain an optional `unavailable` reason, and hosts can supply their own captions through `unavailableImageCopy`.

  无法显示内容的图片现在显示专门设计的默认图，并按界面语言说明原因：图片资源缺失、图片格式不受支持或图片无法读取，不再是写着“已保留的对象”的灰框。导入的 Word 图片保留原尺寸、位置与描述；运行时加载失败的图片使用同一默认图，PDF 导出画不带文字的默认图。图片命令新增可选的 `unavailable` 原因，宿主可通过 `unavailableImageCopy` 提供自己的文案。

- Word documents now lay out Chinese, Japanese and Korean fonts with Word's single-line height, 1.3 times the font's own height, so pages break where Word breaks them. A full-width closing mark such as "。" or "，" may also extend past the end of a line instead of pulling the previous character onto the next line, unless the paragraph turns `overflowPunct` off.

  Word 文档中的中日韩字体按 Word 的单倍行高排版，即字体自身高度的 1.3 倍，分页位置与 Word 一致。“。”“，”等全角收尾标点可以伸出行尾，不再把前一个字一起带到下一行；段落关闭 `overflowPunct` 时保持原来的换行方式。

- Paragraphs now honour Word's text alignment for characters of different sizes on one line: top, centred and bottom alignment place each run within the line's text instead of on the shared baseline, the setting is read from direct formatting and styles and written back, and the Paragraph panel's Chinese typography group offers it.

  段落支持 Word 的“文本对齐方式”：同一行中大小不同的文字可按顶端、居中、底端对齐，不再一律对齐基线；该设置从直接格式与样式读取并写回，段落面板“中文排版”提供选择。

## 0.0.3

## 0.0.2

### Patch Changes

- Preserve legacy Word document default tab intervals through DOCX and LitAST, and consume them in Classic ordinary text after explicit stops and across hanging indents. Keep plain paragraphs on their existing layout path and share the validated default with numbering.

  保留旧版 Word 文档默认制表间隔并贯通 DOCX、LitAST 与 Classic 普通文字布局，超过显式位置后继续默认网格，悬挂首行优先到缩进边缘；无 Tab 段落保留原布局路径，编号共享同一有效缺省值。

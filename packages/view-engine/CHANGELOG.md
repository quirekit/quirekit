# @quirekit/view-engine

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Content-control outlines now enclose the whole table inside them. Tables whose cell margins extend past the text column no longer cross the outline, and spacing before the next paragraph no longer adds an empty strip below a closing table.

  内容控件的边框现在完整包住里面的表格。表格按单元格边距伸出正文栏时不再穿过边框，表格在末尾时，下方也不再多出下一段段前距的空白。

- Correct section page counts, note separators and column wrap at touching edges. Classic OFD export preserves positioned paragraph frames and vertical text alignment, and keeps real tabs editable without including leader dots in searchable text.

  修复连续节页数、后续节脚注分隔段和分栏边界的换行。Classic 导出 OFD 时保留独立段落框与文字顶底对齐的外观，制表位前导符不再混入可搜索正文，原始制表符仍可编辑。

- Classic now preserves the DOCX setting for underlining trailing spaces. Visible underlined blanks fit within the line when text is right-aligned, centered or justified. Turning off trailing underlines keeps the spaces editable.

  Classic 现在会保留 DOCX 的行尾空格下划线设置。右对齐、居中和两端对齐时，可见的填空线会计入行宽。关闭行尾下划线后，空格仍可编辑。

## 0.5.0

### Patch Changes

- Fields now show a light gray on screen: under the pointer, one step darker while the caret or selection is inside, or always. Choose When selected, Always or Never in View → Field shading; the choice is kept per browser, and the shading is never printed, exported, saved, undone or shared with collaborators.

  域现在会在屏幕上显示浅灰底纹：鼠标移到域上时出现，光标或选区在域里时深一档，也可设为始终显示。在“视图 → 域底纹”中可选“选中时显示”“始终显示”或“不显示”，选择按浏览器保存；底纹不会打印、导出、保存，也不进撤销，不发给协作者。

- A paragraph with space before no longer lands on top of a floating table as wide as the column; it moves below the table.

  整栏宽的浮动表格后面，有段前距的段落不再压在表格上，而是排到表格下面。

- Continue long footnotes on pages of their own after the last text, or before text that starts a new page, instead of drawing them off the page. The footnote separator now takes one body line, as in Word.

  正文结束后还没排完的长脚注，以及要另起页的正文之前没排完的脚注，现在排到单独的页上，不再画出纸外；脚注分隔线的高度与 Word 一致，占正文一行。

- The first line of a page no longer appears at the bottom of the page before it. When a page broke inside a paragraph, rounding could place the next page's first line under the previous page's text and leave an empty line at the top of its own page. This could happen while typing and also right after opening a long document.

  一页的第一行不再画到上一页的末尾。分页落在段落中间时，数值舍入可能让下一页的首行跑到上一页正文下面，自己那页的顶上空出一行。打字时会出现，刚打开长文档时也会出现。

- The blank page before a section that starts on an odd or even page now follows page numbers instead of counting sheets, as Word does. When odd and even pages differ, or margins are mirrored, a next-page section that restarts its numbers also gets the blank page Word adds.

  With the gutter at the top, turning a page and inserting a portrait or landscape blank page now take the gutter from the page height instead of its width.

  从奇数页或偶数页开始的节，前面是否补空白页改为按页码判断，与 Word 一致，不再按纸张张数。文档设置了奇偶页不同或对称页边距时，重新编号的“下一页”节也会像 Word 那样补上空白页。

  装订线在上方时，旋转纸张方向以及插入横向或纵向空白页，会从页面高度而不是宽度里扣除装订线。

- A Format shape panel sets a shape's or text box's fill, outline and shadow. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, patterns, outline width, dash, compound type and transparency, and the shadow's color, blur, distance and angle. All eleven standard dashes are kept when a document is saved, and drawn with the standard lengths.

  新增“形状格式”面板，可以设置形状和文本框的填充、轮廓和阴影。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，图案，轮廓的粗细、线型、复合类型和透明度，阴影的颜色、模糊、距离和角度。标准的 11 种线型保存后不再变成别的线型，虚线长度按标准绘制。

- Text with a solid Word text fill is now drawn in the color and opacity of that fill, as in Word. Choosing a font color removes the solid fill from the selected text so that the new color shows.

  带纯色“文本填充”的 Word 文字现在按填充的颜色和不透明度绘制，与 Word 一致。改字体颜色时会去掉所选文字的纯色填充，新颜色能直接看到。

- Tables whose columns fit their content now have the same column widths as in Word: the widths of the cells decide instead of the recorded grid, and a word that does not fit widens the table. A column inserted into a table with set widths takes the width of the column beside it instead of almost none.

  由内容决定列宽的表格，列宽与 Word 一致：以单元格的宽度为准，不看文件里记的网格，放不下的长词会撑宽表格。在有列宽的表格里插入列时，新列与旁边的列同宽，不再窄得看不见。

- A table floating inside a table cell is now drawn. As in Word, it is placed from where it stands in the cell, by its horizontal and vertical offsets, whatever page or margin it is anchored to, and the cell grows to hold it.

  单元格里的浮动表格现在会画出来。与 Word 一样，它从在单元格里的位置按横向、纵向偏移摆放，不看锚定的是页面还是页边距，单元格随之撑高。

- Typing in a document whose tables follow text wrapped around objects is faster. Every table before the caret keeps its layout, including tables that wrapping tries at several heights. In a 77-page thesis, a character typed near the end now lays out 4 tables again instead of 20.

  正文环绕图片等对象、后面又有表格的文档，打字更快。绕排时表格会在几个高度反复试排，现在光标之前的表格都沿用已有的排版结果。一份 77 页的论文在末尾打一个字，重新排版的表格从 20 次减到 4 次。

- In columns of different widths, a table fits the column it lies in and no longer covers the next one.

  分栏宽度不等时，表格按所在的一栏排，不再盖住相邻的栏。

- Set the text of text boxes on the document line grid, as Word does. Lines in boxes were closer together than in Word when the document had a grid.

  文本框里的文字按文档的行网格排，与 Word 一致。此前文档有行网格时，框里的行比 Word 更密。

- A text box that resizes to fit its text also grows inside a table cell, so the added text stays visible.

  设为随文字调整大小的文本框放在表格单元格里也会变高，新增的文字不再被裁掉。

- WordArt fill, outline and shadow are set in the Text panel. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, outline width, dash and transparency, and the shadow's color, blur, distance and angle. Rectangular and path gradients are drawn as such instead of as radial ones.

  艺术字的填充、轮廓和阴影在“文本”面板设置。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，轮廓的粗细、线型和透明度，阴影的颜色、模糊、距离和角度。矩形和路径渐变按各自的样子绘制，不再画成径向渐变。

- Indents set in characters are as wide as in Word: left and right indents count in the size of the default paragraph style, the first line and hanging amount in the size of the first text. Paragraphs that only say "zero characters" keep the indent of their list or style instead of losing it.

  按“字符”设置的缩进与 Word 一样宽：左右缩进按默认段落样式的字号算，首行与悬挂按段首文字的字号算。只写了“0 字符”的段落沿用编号或样式的缩进，不再被清掉。

- Letters are kerned only where the document turns kerning on, adjacent full-width punctuation is squeezed only in kerned text, a line gives up at most 0.59 of a character to keep its last mark, and spaces beside Chinese text are half a character wide when the document balances full-width and half-width characters. Line breaks in imported Word documents move accordingly.

  只有文档开启了字距调整的文字才调整西文字距、挤压相邻全角标点；一行最多让出 0.59 个字宽来收进行末标点；文档开启“平衡全角半角字符宽度”时，中文旁的空格为半个汉字宽。导入的 Word 文档换行位置随之变化。

- Lines in Word documents are as tall as in Word, and text sits at Word's height in them: Western line heights are no longer rounded to whole pixels, the extra space of multiple line spacing goes below the text and that of a minimum above it, only the lines of a paragraph that hold larger text take more grid lines, and documents that leave out the fonts' line gap are laid out without it.

  Word 文档的行高和文字在行里的高低与 Word 一致：西文行高不再取整到像素；倍数行距多出的空间放在字下，最小值行距多出的空间放在字上；有行网格时，一段里只有含大字的那几行多占格；文档设置“行高不含行间空隙”时按该设置排版。

- Text boxes that do not wrap now keep each paragraph on one line and are as wide as that line, as in Word. WordArt between two curves, the square shape included, is stretched over its whole text area, and letters set so tightly that they touch stay solid.

  设为不自动换行的文本框现在每段只排一行，框宽随文字变化，与 Word 一致。“正方形”“波形”等艺术字会铺满整个文字区，字距很小、笔画相连时保持实心。

## 0.4.0

### Patch Changes

- Classic keeps text with a shared DOCX width on one line across formatting changes, including compressed headings with extra spacing after the last character. Changing the character scale releases the shared width and applies the new percentage to the selection. Undo restores the original width.

  Classic 导入 DOCX 时，同一组“调整宽度”的文字会整组排版，即使字距或颜色不同，压缩标题的末字也不会单独换行。手动修改字符缩放时会解除该组定宽，只改变选中文字的比例。撤销可恢复原来的定宽。

- Restoring the original character width percentage on a full fitted heading brings back its DOCX width. Classic now labels this setting “Character width scale”. Repeated header and footer text boxes show each page’s number and center auto-sized labels using their actual width. A standalone page break at the bottom of a page no longer creates an extra blank page.

  选中整组定宽标题并将字宽百分比改回原值时，Classic 会恢复 DOCX 的原始定宽。设置名称改为“字符宽度缩放”。页眉页脚文本框按页显示页码，自动宽度的居中标签按实际内容对齐。页底独立的分页符不再额外产生空白页。

- Typing in long documents no longer rebuilds every block after the caret on each frame just to look for floating tables.

  长文档输入时，每帧检查浮动表格不再重建光标之后的全部块，逐键耗时明显下降。

- Floating text boxes set to fit their content now shrink to the measured text height. Selection handles and hit areas follow the fitted frame, including page numbers in headers and footers. Fixed-size boxes retain their dimensions.

  启用自动适应的浮动文本框会随内容缩短而降低高度。选框手柄和点击范围与实际框高一致，页眉页脚中的页码也适用。固定尺寸的文本框保持原大小。

- Chinese text in a heading that carries character formatting now uses the heading theme's East Asian font, so heading lines get the same East Asian line height as Word instead of being set too tight.

  带字符格式的标题段落中，中文改用标题主题的东亚字体，行高与 Word 一致按东亚行框计算，不再偏低。

- Typing before page-number or other pagination fields keeps each section's retained layout instead of laying the section out again, because remembered field text now follows the positions moved by the edit.

  在页码等分页域之前打字时，记住的域值会随编辑平移位置，各分节的保留排版不再被丢弃重排。

- Space before and after a paragraph set in lines now matches Word: one line is the section's document grid pitch, or 12pt without a grid, whatever the paragraph's font size and line spacing. Documents with large headings or multiple line spacing may take fewer pages.

  以「行」为单位的段前、段后间距与 Word 一致：一行等于本节的网格行距，没有网格时是 12 磅，不再随字号和行距变大。有大标题或倍数行距的文档页数可能减少。

- Reuse paragraph measurements and page geometry across rendering passes. Editing a long paragraph with a known change position avoids rescanning its text. Selection highlights and drawing previews keep their layer order during partial updates.

  编辑器在多次渲染之间复用段落测量结果和页面几何信息。编辑长段落时，已知修改位置即可跳过额外的文本扫描。局部刷新时，选区高亮和绘图预览保持原有图层顺序。

- Comments and revisions stay readable on crowded pages. Cards are arranged per page and no longer make the document longer: when a page has no room, unselected items become one-line rows and the rest are counted as "N more on this page". The selected card lines up with its text, long threads scroll inside the card, and consecutive paragraphs deleted by one author share a card. Clicking text never scrolls the document, clicking a card scrolls only when its text is off screen, unsent replies stay open, and text that carries both a comment and a revision can be clicked again. Cards and lines also follow zoom changes.

  批注和修订很多时，页边栏仍然清楚好读。卡片按页排列，不再把文档撑长：一页放不下时，没选中的缩成一行，其余合计为“本页还有 N 条”。选中的卡片与正文对齐，很长的批注在卡片内滚动，同一作者连续删除的几段合成一张卡片。点正文时文档不滚动，点卡片只在正文不可见时才滚动，没发出的回复会一直保留，同时带批注和修订的文字也能点中。缩放后卡片和连线的位置保持正确。

- Characters of a list number that a right-to-left paragraph orders right to left, such as the brackets of “(1)” or the period of “1.”, now use the complex-script font as Word does, while digits keep the Latin font.

  从右到左段落中按从右到左方向排列的编号字符（如“(1)”的括号、“1.”的句点）按 Word 规则使用复杂文字字体，数字仍用西文字体。

- List numbers in right-to-left paragraphs follow the Unicode bidirectional order as Word does, so “1.” paints its period on the left and “(1)” keeps its brackets facing the right way; each run still uses its own script font.

  从右到左段落的编号按 Word 的 Unicode 双向顺序绘制，“1.”的句点在左侧，“(1)”的括号方向正确；各段仍使用各自文种的字体。

- Header, footer, footnote and text box paragraphs shown by sections of different widths keep their measured input for each width, so typing no longer reshapes them every keystroke.

  页眉、页脚、脚注和文本框中的段落在不同宽度的分节里显示时，各宽度的测量结果分别保留，打字时不再每键重新排字。

- Typing in a document with many styled tables keeps the layout of unchanged paragraphs instead of laying the whole section out again, because table cells with equal style layers now share one measurement context.

  在含大量带样式表格的文档中打字时，样式层相同的单元格共用同一测量上下文，未改动段落的排版直接复用，不再整节重排。

- Tables whose content, position and width did not change keep their laid-out result between keystrokes instead of being laid out again, so typing in documents with many tables is much faster when the edit is after them.

  内容、位置和宽度都没有变化的表格在按键之间直接沿用上一次的排版结果，不再重新排版；在含大量表格的文档里，编辑点之前的表格不再拖慢打字。

- The caret in vertical table cells is a horizontal bar as long as the font is tall and follows each character down the column, in Canvas and SVG, and carets in table cells span the font's caret height like body text.

  竖排表格单元格中的光标改为横条，长度等于字号对应的光标高度，并随字符沿列移动，Canvas 与 SVG 一致；表格单元格内的光标高度与正文一致，按字体计算。

- Text near the end of a column on a vertical page no longer disappears in narrow windows or while an IME composition makes the column overflow: the visible window now also covers the page body in its unturned coordinates.

  竖排页每列靠下的文字在窄窗口中、或输入法预编辑让该列溢出时不再消失：可见区域裁剪同时覆盖竖排页转向前的正文坐标。

- Paragraph marks and space dots shown with invisible characters now sit in their column on a vertical page and turn with the text, instead of landing at their unturned positions.

  显示不可见字符时，竖排页上的段落标记和空格点画在所在列中并随文字转向，不再落在转向前的位置。

- Clicks, the caret, selections and arrow keys in a vertical text box follow the turned text: a click lands on the character under the pointer, the caret lies across the column, and up and down move along the column.

  竖排文本框里的点击、光标、选区和方向键按转向后的文字计算：点击落在指针下的字上，光标横跨列宽，上下键沿列移动。

- Pictures that carry a Word online video now show a play button over their poster in both Canvas and SVG views.

  带 Word 在线视频的图片现在会在封面上显示播放键，Canvas 与 SVG 渲染一致。

- List numbers pick a font for each character from the Latin, East Asian, and complex-script fonts as Word does, so a Chinese number such as “五、” uses the paragraph's East Asian font instead of its Latin font; paragraph marks keep all three script fonts and the font hint.

  编号按 Word 规则逐字选择西文、东亚或复杂文字字体，“五、”等中文编号使用段落的中文字体而不再使用西文字体；段落标记保留三种文种字体和字体提示。

- List numbers that mix scripts, such as “第 1 条” or “1、”, now draw each run of characters in its own Latin or East Asian font as Word does, instead of relying on browser fallback through one combined font list.

  混合文种的编号（如“第 1 条”“1、”）按 Word 规则逐段使用各自的西文或中文字体绘制，不再依赖单个合并字体列表的浏览器回退。

- Word documents now keep the first paragraph's space before at the top of the document and of each new section, fit a body line at the page end by its text so multiple line spacing may run into the bottom margin, and size lines as Word does: spaces and the paragraph mark no longer enlarge a line with text, and an image-only line ends at the image's bottom. Headers holding only a picture no longer push the body down, and pages break where Word breaks them.

  Word 文档的文档开头和每节开头首段保留段前距；正文行在页尾按文字底判断能否放下，多倍行距的额外空白可以伸进下边距；行高按 Word 计算：有文字的行不再被空格和段落标记撑高，只有图片的行在图片底部结束。只有图片的页眉不再把正文往下推，分页位置与 Word 一致。

- Paragraphs with automatic spacing before or after (`w:beforeAutospacing`/`w:afterAutospacing`, common in documents converted from HTML) now get Word's 14pt instead of the numeric value next to the switch, dropping to zero at the start of a container, at the end of a table cell and between items of the same list, so such documents paginate like Word.

  段前、段后设为“自动”的段落（`w:beforeAutospacing`/`w:afterAutospacing`，HTML 转换的文档里很常见）改按 Word 的 14pt 排版，不再使用开关旁边的数值；在容器开头、表格单元格末尾以及同一列表的相邻项之间取 0，这类文档的分页与 Word 一致。

- Inline pictures rotated between 45° and 135° (or 225° and 315°) now take their rotated width and height in the line, as Word does in documents saved in its current compatibility mode, so rows and pages reflow around them; the picture, its selection handles and hit area stay centred on that footprint. Documents in older compatibility modes keep the unrotated footprint.

  行内图片旋转到 45° 至 135°（或 225° 至 315°）之间时，按转后的宽高在行内占位，与 Word 当前兼容模式下的效果一致，所在的行和页面随之重新排版；图片、选中手柄与点击区域居中放在这个占位上。旧兼容模式的文档仍按未旋转的尺寸占位。

- Text in vertical sections can now be edited where it appears: clicks land on the character under the pointer, the caret is a horizontal bar, selections highlight down the columns and across pages, the input method window follows the caret, and the arrow keys follow the columns (down and up move along a column, left and right move to the next or previous column).

  竖排节的文字现在可以在显示位置直接编辑：点击落在指针下的字上，光标是横条，选区沿列高亮并可跨列跨页，输入法候选窗跟随光标；方向键按列走，↓↑ 沿列移动，←→ 换到后一列或前一列。

- On a vertical page printed on landscape paper, the header, the footer and their page numbers stay horizontal at the top and bottom of the page, as in Word, and editing them keeps an upright caret.

  横向纸张的竖排页上，页眉、页脚及其页码与 Word 一样保持横排在页面上下，编辑时光标也不会被转向。

- Vertical sections now lay out and paint as Word shows them: columns run top to bottom and advance from right to left, Chinese and Japanese characters stand upright while Latin text and equations lie on their side, two text columns become a top and a bottom band, footnotes sit at the left of the page, and the header and footer stay horizontal. Canvas and SVG rendering agree.

  竖排节现在按 Word 的样子排版和绘制：每列自上而下、从右向左换列，中日文字直立，西文与公式侧躺；两栏变为上下两段，脚注位于页面左侧，页眉页脚保持横排。Canvas 与 SVG 渲染一致。

- Inline pictures in vertical sections stay upright as in Word: each takes the width of a column and its own height along the column, and the text around it centers on the column.

  竖排节里的行内图片与 Word 一样保持正立：横向占一列宽、沿列占自身高度，前后文字沿列中线对齐。

- Tables in vertical sections stay horizontal as in Word: the table keeps its orientation at the start of the column where it stands, and the following columns start below it. Clicks, arrow keys and table handles work inside it, and clicks reach the full length of every vertical column.

  竖排节里的表格与 Word 一样保持横排：表格按原方向放在所在列的起点，后续各列从表格下方开始排。表格内可以点击、用方向键移动并显示表格操作手柄；竖排列的整列长度都能点中。

- Word documents now collapse paragraph spacing across content controls and section breaks as Word does: the space between a paragraph and the first or last paragraph inside a content control is the larger of the two, a new section's first paragraph keeps only the space before that exceeds the previous section's space after, and a continuous section starts that space below the previous content. Tables in documents without a default table style use Word's built-in Normal Table, so their cells have no top or bottom padding.

  Word 文档的段距跨内容控件和分节符时按 Word 规则折叠：段落与内容控件内首段或末段之间取两者较大的间距；新节首段只保留超出上一节段后距的段前距，连续节从上一节内容下方相应位置开始。没有默认表格样式的文档使用 Word 内置的普通表格，单元格上下不再留空。

- Table cell content is now cut at the cell border sideways and at the cell margins vertically, as Word does: text with a negative indent, hanging markers and inline pictures larger or rotated past the cell no longer paint into neighbouring cells or outside the table. Floating pictures are still drawn in full.

  表格单元格内容按 Word 的方式裁剪：左右裁到单元格边框，上下裁到单元格边距内。负缩进的文字、悬挂的编号以及超出单元格或旋转后越界的行内图片，不再画到相邻单元格或表格外面。浮动图片仍完整显示。

- Classic, the slide editor and qo now project letter outlines through WordArt envelopes and fit multiple rows together. Both editors offer all 40 transforms. Classic keeps unwrapped arches on one line and temporarily straightens the active text box so selection and typing follow the visible text.

  Classic、演示编辑器和 qo 现在按字形轮廓绘制艺术字，并统一适配多行变形。两个编辑器都可以选择 40 种变形。Classic 对不换行的拱形文字保留自然行宽，进入编辑时临时展平当前文本框，让选区和输入位置贴合文字。

- Text next to a tall floating object now keeps its last fitting line on the current page when pagination alternates between two line breaks. The next page resumes at full width.

  当高浮动对象旁的正文在两个分页位置间反复调整时，当前页保留能放下的最后一行，下一页恢复全宽排版，避免正文与浮动对象重叠。

- Typing in a section with a wrapped floating object no longer reshapes every paragraph above the object: a paragraph whose lines all end above the rows the object narrows keeps its layout, which makes each keystroke in the default Classic document about a fifth faster.

  在含文字环绕浮动对象的分节中打字时，行全部位于对象收窄行之上的段落直接保留排版，不再逐段重排；Classic 默认文档每次按键约快五分之一。

## 0.3.3

### Patch Changes

- In balanced columns, a paragraph whose wrapping object is offset from it now starts in the next column when the object would reach past the column bottom, so the paragraph and its object stay together as in Word.

  在平衡分栏中，段落带着相对它偏移、让文字绕排的对象时，如果对象会超出栏底，段落改从下一栏开始，段落与对象保持在一起，与 Word 一致。

- Narrow floating tables now wrap body text around both sides as Word does, keeping their distance from text, and auto-width floating tables shrink to their column widths before alignment. Table settings › Layout edits the distance from text on each side, and a newly floated table keeps Word's 0.32 cm on its left and right.

  不占满版心的浮动表格按 Word 的方式让正文在两侧绕排，并保留距正文的间隔；自动宽度的浮动表格先按列宽收窄再对齐。“表格设置 → 布局”可以修改距正文上下左右的距离，新设为浮动的表格左右各留 Word 默认的 0.32 cm。

- Shadow, outline, engrave and emboss text effects are now drawn as Word draws them: a light grey shadow, a hollow face with a hairline, and engraved or embossed text over a grey copy with a black edge. SVG output draws a differently colored text stroke over its fill, as Canvas does.

  阴影、空心、阴文、阳文文字效果现在按 Word 的画法显示：浅灰阴影、细线勾边的空心字，以及带灰色副本和黑边的阴文、阳文。SVG 输出中与填充异色的文字描边画在填充之上，与 Canvas 一致。

- Shapes draw gradient and pattern fills, double and triple outlines and outer shadows as Word does, in both Canvas and SVG, and keep them through DOCX import and export. The shape toolbar's new Shape effects menu switches between solid, gradient and pattern fills, picks a gradient direction or pattern, sets single, double or triple lines and turns the shadow on or off.

  形状按 Word 的方式绘制渐变填充、图案填充、双线和三线边框以及外部阴影，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。形状工具栏新增“形状效果”菜单，可以切换纯色、渐变、图案填充，选择渐变方向或图案，设置单线、双线、三线，以及打开或关闭阴影。

- Text boxes support Word text direction: vertical text with upright East Asian characters, and text rotated 90° or 270°. DOCX import and export keep the direction, both Canvas and SVG draw it, and the text box context menu switches it.

  文本框支持 Word 的文字方向：东亚字直立的竖排，以及整体旋转 90° 或 270°。DOCX 导入导出保留方向，Canvas 与 SVG 都能绘制，文本框右键菜单可以切换。

- WordArt text transforms such as arches, circles and waves are drawn in Canvas and SVG. DOCX import and export keep the transform, and the text box context menu changes it.

  艺术字的文字变形（弯弧、圆、波形等）在 Canvas 与 SVG 中绘制，DOCX 导入导出保留变形，文本框右键菜单可以更换。

- Unequal-width columns wrap each column at its own width as Word does, instead of laying every column out at the narrowest width. Page → Columns can now clear Equal column width and edit each column's width and spacing.

  不等宽分栏的每一栏按自己的宽度折行，与 Word 一致，不再统一按最窄栏排版。“页面 → 分栏”可以取消“栏宽相等”，逐栏修改宽度和间距。

- Text draws Word's text fill, text outline and text shadow effects, including gradient and hollow WordArt text, in both Canvas and SVG, and keeps them through DOCX import and export. The text panel's new WordArt effects section sets the fill, outline and shadow of the selected text.

  文字按 Word 的方式绘制文本填充、文本轮廓和文字阴影效果，包括渐变艺术字和空心字，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。文字面板新增“艺术字效果”分组，可以设置所选文字的填充、轮廓和阴影。

## 0.3.2

### Patch Changes

- Character borders from Word (`w:bdr`) now display around the text: adjacent runs with the same border share one box, and double borders paint both lines in Canvas and SVG. The border is kept as a `textBorder` attribute on the textStyle mark and written back on export.

  Word 的字符边框（`w:bdr`）现在会显示在文字周围：相邻且边框相同的文字共用一个框，双线边框在 Canvas 与 SVG 中都画出两条线。边框作为 textStyle 标记的 `textBorder` 属性保存，导出时写回。

- Comma emphasis marks from Word documents are now drawn like Word's: a slanted ideographic-comma stroke about a fifth of the font size above each character, with a small gap above the glyphs, in both the Canvas and SVG renderers. They were previously tiny dots that touched the characters and were easy to miss.

  Word 文档中的逗号式着重号现在按 Word 的样子绘制：每个字上方一个约五分之一字号大小的斜顿点，与字形之间留出小空隙，Canvas 与 SVG 渲染一致。此前它只是贴着字顶的小点，几乎看不出来。

- Double paragraph and page borders now draw as two lines of the set width with an equal gap, as in Word, instead of two hairlines; triple and small-gap thin-thick borders also draw their lines, so a thin-thick page border shows a thick outer and thin inner line on every side.

  段落与页面的双线边框按 Word 方式画成两条设定宽度的线、中间留等宽间隙，不再是两条细线；三线和小间距粗细线边框也会画出各自的线条，粗细线页面边框四边都是外粗内细。

- Lines holding a footnote or endnote reference keep their normal height on a line grid instead of taking two grid lines. A footnote that continues on the next page now shows the document's continuation notice, such as "(continued)", below its last line on the page, and the continuation separator on the next page is as short as the normal separator, as in Word.

  含脚注或尾注引用的行在行网格中保持正常行高，不再占两格。跨页续排的脚注会在本页末行下方显示文档定义的续接通知（如“（转下页）”），下一页的续接分隔线与普通分隔线等长，与 Word 一致。

- Multiple and at-least line spacing now take effect in documents with a line grid, including spacing inherited from styles: 1.5 or 2.5 lines scale the grid pitch and an at-least height raises the line with the extra space above the text, as in Word.

  设置了文档网格的文档中，倍数行距与最小值行距（含样式继承的行距）现在生效：1.5 倍、2.5 倍按网格行距的倍数排版，最小值行距把行抬高并把多出的空间放在文字上方，与 Word 一致。

- List items whose number is followed by a space or by nothing now start their text right after the number, and a custom tab stop set for the number is honored, as in Word. Such items previously started their first line at the hanging indent.

  编号后为空格或无分隔字符的列表项，正文现在紧跟编号排版；为编号单独设置的制表位也会生效，与 Word 一致。此前这类列表项的首行正文总从悬挂缩进处开始。

- Text keeps wrapping around floating objects on a page when one object positioned relative to a character or a column moves with its own wrap; that object is held at a settled position instead of turning off wrapping for every object in the section.

  当某个相对字符或相对栏定位的浮动对象随自身绕排来回移动时，页面上的文字仍会绕排所有浮动对象；该对象停在稳定的位置，不再让整节对象都取消绕排。

- Bullets written in the Symbol or Wingdings font and picture bullets now display as in Word instead of missing-glyph boxes. Symbol dots, Wingdings arrows, squares and check marks show as their Unicode equivalents, and picture bullets show their image scaled with the marker font size. The original font, character and picture are kept on export.

  用 Symbol 或 Wingdings 字体写的项目符号以及图片项目符号现在与 Word 显示一致，不再是缺字方框：Symbol 圆点、Wingdings 箭头、方块和对勾显示为对应的 Unicode 字符，图片项目符号按编号字号缩放显示图片。导出时保留原字体、原字符和图片。

- Table cells in Word 2003–2010 compatibility documents that set "adjust line height to grid height in the table" now follow the section line grid, so their rows are as tall as in Word. The paragraph model now decides whether table-cell paragraphs use the grid.

  在 Word 2003–2010 兼容模式下勾选了“调整表格中的行高以适应网格高度”的文档，表格单元格现在按节的行网格排版，行高与 Word 一致。单元格段落是否参与网格改由段落模型决定。

- Washed-out picture watermarks now match Word and WPS: they keep full strength under an inactive header instead of turning translucent on a page background color, and the washout lightens colors as much as Word does.

  冲蚀图片水印与 Word、WPS 一致：在非活动页眉下保持原强度，不再在页面背景色上变成半透明发灰；冲蚀的提亮程度也与 Word 相同。

- Check-box content controls now show their ☒/☐ characters as Word does instead of an editor-style check box, and still toggle on click. Legacy check-box form fields show a font-size box, crossed when checked, and drop-down form fields show their selected entry. Lines holding these fields no longer grow taller on a document grid. The original form-field data is kept on export.

  复选框内容控件现在与 Word 一样显示 ☒/☐ 字符，不再画成编辑器样式的勾选框，点击仍可切换。旧式复选框窗体域显示与字号等高的方框，选中时带叉；下拉窗体域显示当前选中的条目。含这些域的行在文档网格下不再被撑高。导出时保留原始窗体域数据。

## 0.3.1

## 0.3.0

### Patch Changes

- Footnotes of a section set to restart on each page are numbered from the page holding each reference, at the reference and before the note text, as Word numbers them. The Footnotes and endnotes panel and the AI note numbering command offer the option.

  节设置为每页重新编号时，脚注按引用所在页编号，正文引用与注释开头的编号都与 Word 一致。“脚注和尾注”面板与 AI 的注释编号命令都提供这一选项。

- Footnotes can sit below the text instead of at the page bottom, and endnotes can follow each section instead of the whole document, as Word lays them out. The Footnotes and endnotes panel, the note numbering command and the AI command set the location, and DOCX keeps it both ways.

  脚注可以紧跟正文排在文字下方，尾注可以排在每节结尾，排版与 Word 一致。“脚注和尾注”面板、注释编号命令与 AI 命令都可以设置位置，DOCX 导入导出保留该设置。

## 0.2.1

## 0.2.0

### Patch Changes

- Sections can show line numbers and place their text vertically on the page as in Word: line numbers restart on each page or section or run through the document, show every Nth line from any start and can be left out for single paragraphs; text can be centered, bottom-aligned or justified between the margins. Both paint in Canvas and SVG, are set from the Page tab, the paragraph settings or the AI, and round-trip through DOCX.

  分节可以像 Word 一样显示行号并设置页面垂直对齐：行号可每页、每节重新编号或全文连续，可从任意数字开始、每隔几行显示，并可让单个段落不参与编号；正文可在上下页边距之间居中、底端对齐或两端对齐。两者在 Canvas 与 SVG 中显示，可从“页面”功能区、段落设置或 AI 设置，并经 DOCX 往返。

- A page break that ends a paragraph keeps the paragraph mark on its own line as in Word, so the next page starts with the next paragraph instead of an empty line; the document's last paragraph and documents that set the Word 2010 page break compatibility option still move the mark to the new page.

  段末分页符的段落标记与 Word 一样留在分页符那一行，下一页从下一段开始，不再多出一个空行；全文最后一段，以及设置了 Word 2010 分页兼容项的文档，段落标记仍落到新的一页。

## 0.1.0

### Patch Changes

- A click on text that lies over a picture or shape behind the text now places the caret in the text instead of selecting the drawing, as in Word; the drawing is still selected where no text covers it. Dragging a text selection across such a drawing keeps selecting text.

  压在“衬于文字下方”图片或形状上的文字，点击时定位到文字而不是选中图形，与 Word 一致；没有文字的地方仍可选中图形。拖选文字经过这类图形时也继续选择文字。

- Block layout keeps the boxes of unchanged paragraphs on both sides of an edit in a long section instead of placing each paragraph again; a paragraph that only moved in the document gets its box when it is first read.

  长分节里编辑点前后未改动的段落，块布局整段沿用上一帧的盒子，不再逐段放置；只在文档里移动了位置的段落，等到第一次被读取时才生成它的盒子。

- The text caret is now sized from the font size alone, 15/16 em above the baseline and 1/4 em below, instead of filling the whole line. East Asian and Latin text, collapsed hidden text, paragraph ends and empty lines of one size share one caret height. Line height, pagination and selection highlights are unchanged. `resolveQuireTextFragmentCaretRect` returns this box.

  文字光标改为只按字号取高（基线以上 15/16 em、以下 1/4 em），不再撑满整行。同一字号下，中文、西文、折叠的隐藏文字、段尾与空段落的光标高度一致。行高、分页和选区高亮不变。`resolveQuireTextFragmentCaretRect` 返回这一光标框。

- The canvas caret now takes the color of the text it sits in, so it stays visible in light text on dark text boxes, shaded cells and paragraphs. Text without its own color keeps the default caret color.

  画布光标改为跟随所在文字的颜色，在深色文本框、深色底纹单元格和段落里的浅色文字中也能看清。没有单独设置颜色的文字仍用默认光标色。

- Show chapter numbers in page numbers as Word does. A section that includes the chapter number shows the number of the last numbered heading of the chosen level up to the end of each page, or the first one after it, then the separator and the page number, as in `6.3–9`; headers, footers and body page fields all follow it. The page-number panel adds Include chapter number, Chapter starts with style and Use separator, and `setWordPageNumber` accepts `chapter`. The page model's `formatPaginationText` receives the page's body ranges.

  页码按 Word 的规则显示章节号：分节选择包含章节号后，每页显示截至本页末尾的最后一个所选级别的带编号标题的编号（前面没有时取后面第一个），再接分隔符与页码，例如 `6.3–9`；页眉页脚与正文中的页码都如此。页码面板增加“包含章节号”“章节起始样式”“使用分隔符”，`setWordPageNumber` 接受 `chapter`。页面模型的 `formatPaginationText` 增加本页正文范围参数。

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- Honor Word's trailing-space wrapping setting and fit Chinese punctuation on tight lines in Classic and its fixed-layout exports. Show the configured page margins when a header or footer occupies part of the text area.

  Classic 和固定版式导出遵循 Word 的行尾空格换行设置，在行宽不足时压缩中文标点空白。页眉或页脚占用正文空间时，编辑器角标显示文档设置的页边距。

- Make lookups in parents with many children independent of their position: pruned traversals compare a wide parent with its previous version instead of testing every child, and the display list reads paragraph text and task state through an offset index. Typing near the end of a long flat document no longer walks the blocks before the caret for these lookups.

  子节点很多的父节点上的查找不再随位置变慢：剪枝遍历只和上一个版本比较子节点，显示列表取段落文字与任务状态改用偏移表二分。在长文档末尾输入时，这些查找不再从头数过前面的块。

- Lines and connectors now draw their arrowheads (triangle, stealth, open arrow, diamond and oval) at the sizes Word uses, and keep them through DOCX import and export. Flowcharts and diagrams built from arrow lines, empty effect lists, hidden extension effects or flipped connectors in scaled groups now import as editable shapes instead of placeholder boxes, and legacy `.doc` files keep more shape types and the straight lines inside groups.

  线条和连接线现在会按 Word 的尺寸绘制箭头（三角、燕尾、开放箭头、菱形和圆点），DOCX 导入导出也会保留。用箭头线组成的流程图和示意图，以及带空效果列表、隐藏扩展效果或在缩放组合中翻转的连接线，导入后成为可编辑图形，不再显示为占位框；旧版 `.doc` 文件也保留更多形状类型和组合中的直线。

- A shape whose drawing payload omits the picture field no longer paints a filled rectangle behind its own geometry, so custom shapes such as corner masks keep their open areas.

  形状的绘图数据省略图片字段时，不再在自身几何之下多画一块填充矩形，遮角等自定义形状的镂空区域得以保留。

- Measure eligible rectangular drawing text boxes before positioning them. Shape auto-fit grows the frame to keep text visible and respects explicit line breaks. DOCX round trips retain the authored dimensions and fitting settings.

  先测量支持自动贴合的矩形文本框，再确定其位置。框可随文字增长并保留显式换行，DOCX 往返保留源尺寸和贴合设置。

- Exported DOCX files now carry the page numbers shown in the editor for page, page-count, section and page-reference fields, including table-of-contents page numbers, instead of empty results marked for refresh. Word no longer asks to update these fields on open, and declining keeps the page numbers. Layout snapshots expose the accepted page-dependent text, and the editor instance reads it with `readPaginationText`.

  导出的 DOCX 中，页码、总页数、节和页码引用域（含目录页码）写入编辑器当前显示的页码，不再是带刷新标记的空结果。Word 打开时不再因为这些域询问是否更新，选择“否”也能看到页码。排版快照提供已确认的分页文本，编辑器实例可通过 `readPaginationText` 读取。

- Render weights beyond regular and bold from font names. A weight face name such as `Noto Sans SC Light`, `Calibri Light` or `Noto Serif SC Black` falls back to its typographic family at that weight, so canvas measurement, painting and export use the light, medium, semibold or black face; bold on such a font goes one weight heavier. The document keeps the font name unchanged, and the Classic font list offers these weights for application-mounted families that declare them.

  文字可以按字体名呈现常规和加粗以外的字重。`Noto Sans SC Light`、`Calibri Light`、`Noto Serif SC Black` 这类字重字体名缺失时，按同一字族的对应字重绘制，画布量宽、绘制与导出都使用细体、中粗、半粗或特粗字面；这类字体再加粗时加重一档。文档中的字体名保持不变，Classic 字体下拉为声明了多字重的挂载字族列出这些字重。

- Clicking or dragging on the text beside a drop cap or another text frame now places the caret and selection in that text instead of in the frame's paragraph.

  点击或拖选首字下沉及其他文本框架旁边的正文时，光标与选区落在该正文中，不再落进框架段落。

- Text beside a Word frame keeps wrapping around the whole frame on later pages instead of running underneath it after the content above changes height.

  框架旁的正文在后面的页面上也绕开整个框架，上方内容高度变化后不再压到框架下面。

- Opening large DOCX files allocates about a fifth less temporary memory and peaks lower. The styles part is parsed once for all readers in an import, OOXML structure parsing and namespace indexing no longer allocate per element, the authoring API is shared between converted nodes, and table-cell query products are copied once. Exported documents are unchanged.

  打开大型 DOCX 时的临时内存分配减少约五分之一，峰值更低。一次导入中样式部件只为各读取方解析一次；OOXML 结构解析与命名空间索引不再按元素分配；写作接口在各节点间共享；表格单元格的查询产品只复制一次。导出结果不变。

- Large tables respond faster to clicks and typing. Border classification, layout result validation, row text slicing and gridline guides now look cells up by row and id instead of rescanning the whole table, so their cost grows with the number of cells rather than its square.

  大表格的点击与输入更快响应。边框外圈判断、排版结果校验、行文字切分和表格虚框改为按行号与 id 查找单元格，不再反复遍历整张表，耗时随单元格数线性增长，而不是平方增长。

- Typing in long tables stays responsive as rows are added. The Word table map is built once per table version instead of once per consumer, and row geometry, row heights, page projection, border merging and cell actions find cells by row or id instead of rescanning the table.

  长表格增加行数后，输入依然跟手。Word 表格映射每个表格版本只构建一次，不再由每个使用方各建一遍；行几何、行高、分页投影、边框合并与单元格操作改为按行号或 id 查找单元格，不再反复遍历整张表。

- Scrolling through a long document no longer keeps a projected copy of every page it passed: projection caches hold their copies only while a frame still uses them, footnote and endnote instances are built only for the pages in the window, and table paint caches keep short digest keys with a smaller bound. On a 177-page document the production build's resident heap drops from 358 to 326 MiB, with the same layout and caret geometry.

  滚动长文档时不再为经过的每一页保留一份投影副本：投影缓存只在仍有帧使用时持有副本，脚注与尾注实例只为窗口内的页生成，表格绘制缓存改用短摘要键并收紧上限。177 页文档在生产构建下常驻堆从 358 MiB 降到 326 MiB，排版与光标几何不变。

- Large documents take less memory: table cells build their caret positions only when an interaction queries them, and paragraph, style-text and table-row layout signatures are kept as short digests. On a 177-page document the resident heap drops from 648 to 583 MiB and the peak from 1,373 to 1,265 MiB, with the same layout. `@quirekit/layout` exports `digestQuireLayoutSignature`.

  大文档占用的内存更少：表格单元格的光标位置在交互查询时才生成，段落、样式文字与表格行的排版签名改为保存短摘要。177 页文档的常驻堆从 648 MiB 降到 583 MiB，峰值从 1,373 MiB 降到 1,265 MiB，排版结果不变。`@quirekit/layout` 导出 `digestQuireLayoutSignature`。

- Large documents open with less memory: text fragments, layout inputs and table-cell query products that compute caret positions or layout signatures on first read now share one getter, so the browser keeps them as compact objects instead of per-object dictionaries. On a 177-page document the production build's resident heap drops from 466 to 416 MiB and the smallest JS heap that can open it from about 940 to 820 MiB, with the same layout and caret geometry.

  大文档打开时占用的内存更少：按需计算光标位置或排版签名的文字片段、排版输入与表格单元格查询产品改为共用一个读取函数，浏览器得以把它们保存为紧凑对象，而不是每个对象一份属性字典。177 页文档在生产构建下常驻堆从 466 MiB 降到 416 MiB，能打开它的最小 JS 堆从约 940 MiB 降到 820 MiB，排版与光标几何不变。

- Opening a document with many tables needs less memory: table cells keep their caret positions and input anchors unbuilt through layout and snapshot adaptation, and caret and input-anchor queries skip cells that cannot contain the position. On a 177-page document the smallest JS heap that can open it drops from about 760 to 670 MiB in the production build, with the same caret geometry.

  打开表格多的文档时需要的内存更少：表格单元格的光标位置与输入锚点在排版和快照适配阶段保持未生成，求光标与输入锚点时跳过不可能包含该位置的单元格。177 页文档在生产构建下能打开它的最小 JS 堆从约 760 MiB 降到 670 MiB，光标几何不变。

- A paragraph at the top of a page that becomes shorter now moves back to the previous page as soon as it fits, instead of staying behind until another edit repaginates the document; a page-break rule such as keep with next that changes without moving any text is applied at once. Pagination after Enter is also several times faster in documents whose paragraphs repeat the same shape.

  页首的段落变短到能放进上一页时，现在会立即回到上一页，不再等其他编辑触发重新分页才纠正；只改了分页规则（例如与下段同页）而文字位置不变时，也会立即生效。段落形状重复的文档里，回车后的分页快了数倍。

- Typing in a long single-section document no longer rebuilds the pagination input of every line on each keystroke: lines are generated only for the page being repaginated and at the edges of the other pages. In a 12000-paragraph document a keystroke frame takes about 13 ms instead of 24 ms and allocates about a third of the memory; pressing Enter is faster as well.

  在很长的单分节文档里打字，不再每次按键为每一行重建分页输入：只生成被重排那一页的行，以及其余各页边缘的行。12000 段的文档里一次按键的排版帧从约 24 ms 降到约 13 ms，分配的内存约为原来的三分之一；回车也更快。

- Render more native Word charts from their saved data, including combination, scatter, bubble, and ChartEx plots. Paint embedded drawings inside text boxes and page notes, preserving the original DOCX chart data.

  从保存的数据渲染更多 Word 原生图表，包括组合图、散点图、气泡图和 ChartEx 图表。绘制文本框与页注中的嵌入对象，并保留原始 DOCX 图表数据。

- Fit nested table grids to their containing cell so text wraps within the visible area and remains editable.

  按父单元格的可用宽度排版嵌套表格，使文字在可见区域内换行并可继续编辑。

- Project nested table rows, cells, and content together when a parent cell spans pages. Classic displays previously hidden nested content and resolves its caret and hit positions on the correct page.

  父单元格跨页时一并投影嵌套表格的行、单元格和内容。Classic 恢复此前漏画的嵌套正文，并在对应页面定位光标和点击位置。

- Selected pictures, shapes and text boxes share the editors' selection look: a thin outline in the theme colour, round white handles ringed in it, and a round rotate button with an arrow above the frame that turns the object freely. Object toolbars open above the rotate button so it stays within reach. Hosts colour the button through the new `buttonStrokeStyle` and `buttonIconStrokeStyle` object-selection roles, and chrome that opens above a drawing keeps clear of it with `quireDrawingRotationButtonReach` or a target's `controlClearance`.

  选中的图片、形状和文本框改用各编辑器统一的选中样式：主题色细边框、主题色描边的白色圆形手柄，以及框上方带箭头的圆形旋转按钮，可自由旋转对象。对象工具栏改在旋转按钮上方弹出，不再挡住按钮。宿主可通过新增的 `buttonStrokeStyle` 与 `buttonIconStrokeStyle` 选中颜色角色设置按钮颜色；在绘图上方弹出的界面可用 `quireDrawingRotationButtonReach` 或对象目标的 `controlClearance` 让开按钮。

- Support all of Classic's underline styles in OFD text. Dotted, dashed, dot-dash and wavy underlines compile to standard stroked PathObjects with native dash patterns or Bézier curves, merging contiguous pieces of one line and pen into a single path, while solid styles keep their filled rectangles. Underline geometry now comes from the shared `@quirekit/renderer/text-decoration` entry, which Classic rendering also uses without visual change.

  OFD 文字支持 Classic 的全部下划线线型。点线、虚线、点划线和波浪线编译为带原生虚线模式或贝塞尔曲线的标准描边 PathObject，同一行同一画笔的连续片段合并为一个路径；实线类仍为填充矩形。下划线几何改由共享入口 `@quirekit/renderer/text-decoration` 提供，Classic 渲染同样使用且外观不变。

- Share Classic click tracking through a document-independent pointer package and expose lightweight word segmentation. Align OFD word, paragraph and table-cell multi-click selection, preserving ranges on pointer release. Keep glyph-path rendering while correcting physical page scaling and projecting crisp carets across zoom and device pixel ratios without opacity-animation resampling.

  将 Classic 连续点击计数抽为独立指针包，并提供轻量分词入口。OFD 复用词、段落及单元格的多击选择规则，松开鼠标后保留扩展选区。继续使用字形路径绘制，修正页面物理比例，并在缩放和不同设备像素密度下绘制清晰光标，避免透明度动画造成二次采样。

- Add independent Chinese and Western font authoring with layered script slots, actual font measurement, caret geometry and native OFD resource round trips. Share the existing Unicode font-slot classifier through a renderer-neutral entry while retaining Classic classification behavior.

  增加独立中文与西文字体编辑，支持分层字体槽、实际字体度量、光标几何及原生 OFD 资源往返。通过中性 renderer 入口复用已有 Unicode 字体槽分类器，保持 Classic 原有分类行为。

- `@quirekit/editor-ui` adds the `./formatting`, `./vue/object` and `./vue/floating-panel` subpaths, which load neither the document core nor the view engine; the package root and `./vue` still export the same names. The object frame now uses `resizeDrawingFrame` and `rotateDrawingFrame`, which move from the view engine into `@quirekit/drawing-geometry` together with `moveDrawingFrame`; the view engine's drawing controller keeps its behaviour and calls them.

  `@quirekit/editor-ui` 新增 `./formatting`、`./vue/object`、`./vue/floating-panel` 子入口，不加载文档内核与视图引擎；包根与 `./vue` 仍导出相同名称。对象外框改用从视图引擎移入 `@quirekit/drawing-geometry` 的 `resizeDrawingFrame`、`rotateDrawingFrame`（另有 `moveDrawingFrame`），视图引擎的绘图控制器行为不变，改为调用它们。

- Page models can reserve extra empty space in the header and footer bands through the optional `bandPadding` member, measured like a story but never painted. Classic uses it to follow Word: with a page color, every page reserves an empty header and footer, and the header one more body line, so pages break where Word breaks them.

  页面模型可以通过可选成员 `bandPadding` 在页眉、页脚区额外预留空段落，按 Story 测量但不绘制。Classic 借此与 Word 一致：设了页面颜色时，每页都为空页眉和空页脚留出位置，页眉另多一个正文空行，分页位置与 Word 相同。

- Typing in a long paginated document no longer tests every layout node and display owner against every page. Pages are found by vertical position, so this part of a keystroke stays the same as the document grows: about 1.8 ms less per key at 230 pages and 4.8 ms less at 460 pages.

  在很长的分页文档里打字时，不再把每个排版节点和显示归属者与每一页逐个比较，改为按纵坐标定位所在的页，这部分开销不再随文档变长而增长：230 页时每次按键少约 1.8 ms，460 页时少约 4.8 ms。

- Expose physical sheet and document page totals together to page-model formatters.

  向页面模型的格式化函数提供同一分页结果中的物理页序号和全文页数。

- Consecutive paragraphs with the same borders and side indents now form one bordered box, as in Word: the top border closes only the first paragraph, the bottom border only the last, the sides and shading run through the spacing between them, and a between border is drawn between paragraphs. Consecutive shaded paragraphs with the same indents also fill the spacing between them.

  边框与左右缩进相同的相邻段落与 Word 一样合成一个框：上边框只在首段、下边框只在末段，左右边框与底纹连续穿过段间距，设置了段间框线时画在段与段之间。缩进相同、只有底纹的相邻段落，底纹同样填满段间距。

- Text beside a picture or shape positioned relative to its paragraph keeps wrapping around the whole object on every page, and an object reaching past the bottom or top of its page no longer narrows the text on the neighbouring page.

  段落相对定位的图片或形状旁的正文在每一页都绕开整个对象；对象超出所在页正文的上下边界时，不再挤窄相邻页面的文字。

- Pictures now show, import and export their outline and fill. As in Word, the outline is drawn entirely outside the picture frame without changing layout, and the fill lies behind the image. DOCX reads and writes them in `pic:spPr`; frameless pictures export unchanged, and styles that cannot be represented are approximated with a warning.

  图片支持显示、导入和导出边框与填充。与 Word 一致，边框整条画在图片框外、不改变排版，填充位于图片下方。DOCX 在 `pic:spPr` 中读写；无边框图片的导出不变，无法表达的样式近似处理并给出警告。

- Wrap overwide auto-fitting text boxes at the containing flow width and position their contextual toolbar using the visible page bounds. Preserve editable lines and physical page sizes when exporting positioned OFD text to DOCX.

  超宽自动贴合文本框按所属正文宽度换行，工具条根据页内可见范围定位。OFD 定位文字导出 DOCX 时保留可编辑的源换行和物理纸张尺寸。

- Keep numbered headers and footers visible on every page when displaying or exporting documents with shared page content.

  含编号的共享页眉和页脚可以在每一页正确显示和导出。

- A selected picture behind the text no longer captures clicks on the text over it: it moves by its edges, as text boxes do, so clicking text inside its frame places the caret there, while blank parts of the picture keep it selected.

  选中衬于文字下方的图片后，点击图片范围内的文字不再被图片拦截：这类图片改为拖动边缘移动（与文本框一致），点文字直接定位光标，点图片空白处仍保持选中。

- Paragraph borders and shading inside a table row that breaks across pages are now painted; a paragraph split by the page break keeps its top border on its first part and its bottom border on its last.

  跨页的表格行里，段落边框和底纹现在会正常绘制；被分页切开的段落只在开头部分画上边框、在结尾部分画下边框。

- Draw one winning line on a table edge shared by two cells whose coordinates differ only by floating-point noise, instead of both cells' borders, as Word does. A page that only touches the top of the next row no longer gets an empty part of that row with a stray line at its bottom.

  相邻两个单元格共用的表格边，坐标只差浮点误差时也只画冲突胜出的那一条线，与 Word 一致，不再两条都画；页面只碰到下一行顶边时，不再在页底多出一段只带一条线的空行。

- Reserve the border a table draws where it breaks between pages, as Word does. The line below the last part on a page hangs below it and must fit in the page body, so a row moves to the next page when it would not; a page continuing the table opens with its top border above the first row's text. Pages break at the same rows as in Word, and the lines at a break no longer overlap the text. Measured containers accept `pageBreakTrailing` for the space an item needs below it when the page breaks after it.

  按 Word 的做法为表格跨页断开处的边框留出空间：页面最后一段下方的线画在其下并必须落在正文区内，放不下时这一行移到下一页；续页从表格上边框开始，首行文字在线下方。分页位置与 Word 相同，断开处的线不再压到文字。分页容器的条目新增 `pageBreakTrailing`，表示在其后断页时需要的下方空间。

- Table cell text is no longer clipped sideways at the cell border, as in Word: a marker hanging on the border between two columns is painted whole in the editor, PDF and OFD. Cells are still culled by their own bounds.

  与 Word 一致，单元格文字在水平方向不再被单元格边框裁掉：压在两列分界线上的记号在编辑器、PDF、OFD 中完整显示；视口剔除仍按单元格自身范围。

- Editing after a large table no longer rebuilds the content placement of its unchanged cells. Each cell keeps its laid-out content and query products while its measured content and geometry stay the same.

  在大表格之后编辑时，不再重建未改动单元格的内容放置。单元格的测量内容和几何不变时，沿用已排好的内容与查询产物。

- Wrap text around cell-anchored square pictures within the cell content area, include them in row height, and keep exact-fit pictures visible after pagination.

  单元格内的方形环绕图片按内容区排版，文字沿图侧换行，表格自动行高容纳完整图片，分页后贴合格高的图片也能正常显示。

- Clicking, the caret, selection and dragging now work inside vertical table cells: a click lands on the character boundary under it, the caret is a horizontal bar across the column, selections highlight along the column, and the up and down arrow keys step through the column one character at a time.

  竖排表格单元格内可以点击定位、显示光标、选择和拖选：点击落在指针所在的字间，光标是横跨该列的横条，选区沿列高亮，上下方向键在列内逐字移动。

- Table cells now lay out and paint vertical text from Word's text direction: `tbRlV` keeps Chinese characters upright in right-to-left columns, `tbRl` and `btLr` turn the whole text. Vertical text does not make its row taller, matching Word, and PDF export follows the screen. The table toolbar and Table settings offer a Text direction choice. Clicking, the caret and selection inside vertical cells are not finished yet.

  表格单元格按 Word 的文字方向排版和绘制竖排文字：`tbRlV` 让汉字直立、从右向左分列，`tbRl` 与 `btLr` 整段转向。与 Word 一致，竖排文字不撑高行；PDF 导出与屏幕一致。表格工具条和“表格设置”可选择文字方向。竖排单元格内的点击定位、光标和选区尚未完成。

- Table gridline guides no longer rebuild border paint for every page of a long table after each edit. Chrome reuses the paint model the display list already resolved, and unchanged page fragments keep their model across edits.

  长表格编辑后，表格虚框不再为每一页重算边框绘制。虚框直接使用显示列表已算好的绘制模型，未变化的页片段在编辑之间沿用原模型。

- Align centred and bottom-aligned cells of a table row divided between pages as Word does: the cell aligns within the part of the row on the page where its content begins, and continues at the top on later pages. The row breaks where its lines sit before alignment, so a short centred cell stays on the first page instead of moving to the next. A bottom-aligned cell no longer loses its first-page part. Canvas, PDF and OFD export follow the same rule.

  表格中被拆到两页的行，居中、底端对齐的单元格改为与 Word 一致：在内容开始的那一页、按这一行在本页的那段对齐，之后各页靠顶。行按对齐前的位置断开，单行居中的内容留在第一页，不再跑到下一页；底端对齐的单元格在第一页不再缺失。Canvas 显示与 PDF、OFD 导出一致。

- Paginating a long table builds its row items faster. Row measurement reads each cell's text directly from its laid-out boxes instead of first building sub-layout roots and projections for every cell.

  长表格分页时生成行条目更快。行测量直接从单元格已排好的盒子读取文字，不再先为每个单元格构建子布局根与投影。

- Text inside shapes and text boxes now follows the text body's vertical anchor: a short story sits in the middle or at the bottom of its frame when the shape says so, as in Word, instead of always at the top.

  形状和文本框里的文字按文本主体的垂直锚定位置排布：文字较少时可以居中或靠下，与 Word 一致，不再总是靠上。

- Hovering a phonetic guide, an inline equation or a field result now shows the text cursor instead of the move cursor. Pictures and shapes keep the move cursor.

  鼠标悬停在拼音指南、行内公式或域结果上时显示文字光标，不再显示移动光标；图片和形状仍显示移动光标。

- Pictures whose content cannot be displayed now show a designed placeholder that states the reason — the image file is missing, its format is not supported, or it could not be read — in the interface language, instead of a gray "preserved object" box. Imported Word pictures keep their size, position and description; images that fail to load at run time use the same placeholder, and PDF export draws it without a caption. Image commands gain an optional `unavailable` reason, and hosts can supply their own captions through `unavailableImageCopy`.

  无法显示内容的图片现在显示专门设计的默认图，并按界面语言说明原因：图片资源缺失、图片格式不受支持或图片无法读取，不再是写着“已保留的对象”的灰框。导入的 Word 图片保留原尺寸、位置与描述；运行时加载失败的图片使用同一默认图，PDF 导出画不带文字的默认图。图片命令新增可选的 `unavailable` 原因，宿主可通过 `unavailableImageCopy` 提供自己的文案。

- Typing in a long section no longer looks up every other paragraph of that section: unchanged paragraphs on both sides of the cursor keep their collected layout input from the previous frame, and a section pushed down by an edit ahead of it is carried over as a whole.

  在长分节里输入时，不再逐个查询这一节的其他段落：光标前后未改动的段落都沿用上一帧收集到的排版输入；前面的编辑把后面的节整体推后时，那一节整段沿用。

- Pressing Enter or pasting paragraphs in a long document no longer repaginates the pages before the edit. An editor that stamps an attribute on the new paragraph in a follow-up transaction used to make the whole document count as changed.

  在长文档里回车或粘贴段落后，不再重新分页编辑点之前的页。此前编辑器在后续事务里给新段落补属性时，整篇文档都会被当成已变化。

- A paragraph that grows or shrinks by a line no longer makes every later paragraph of a long section be laid out and measured again; they keep their boxes and move down or up together.

  长分节里一个段落多出或少掉一行时，其后的段落不再逐个重新排版和测量，而是带着原来的盒子整体下移或上移。

- Pressing Enter, joining two paragraphs or deleting a paragraph in a long section no longer lays out every paragraph after it again. The paragraphs behind the edit keep their layout and are only renumbered, so such an edit in a 6000-paragraph section takes about a tenth of the time it did.

  在长分节里回车、合并两段或删除一个段落时，不再把其后的每个段落重新排一遍。后面的段落沿用已有排版，只重新编号，6000 段的分节里这类操作的耗时降到原来的十分之一左右。

- Pagination measurement keeps the line items of unchanged paragraphs in a long section and no longer builds their boxes on every keystroke.

  长分节里未改动段落的分页测量项直接沿用上一帧的结果，不再每次按键为它们生成盒子。

- The internal table-cell markers of `QuireProseMirrorBlockInputOptions` are renamed from `insideWordTableCell` and `wordTableCellStyleLayer` to `insideTableCell` and `tableCellStyleLayer`, so the engine no longer names Word schema.

  `QuireProseMirrorBlockInputOptions` 的内部单元格标记由 `insideWordTableCell`、`wordTableCellStyleLayer` 改名为 `insideTableCell`、`tableCellStyleLayer`，引擎不再出现 Word 结构的名称。

- Compile the selection structure index without walking parts of the document that hold no selection owner.

  编译选区结构索引时不再遍历不含选区归属节点的部分。

- A paragraph that only moves in the document keeps its text reflow service instead of getting a new one on every keystroke. `QuireBlockTextFlowReflow.reflow` and `reflowInlineReplacements` now take the block's current placement as a required last argument.

  只在文档里移动位置的段落沿用原来的重排服务，不再每次按键新建一个。`QuireBlockTextFlowReflow` 的 `reflow` 与 `reflowInlineReplacements` 新增必填的最后一个参数：块当前的位置。

- Fixed retained layout products keeping old document versions alive: every paragraph that had been edited pinned the editor state of the keystroke that last changed it, so memory grew with the number of edited paragraphs in long documents.

  修复排版缓存留住旧文档版本的问题：每个编辑过的段落都会钉住它最后一次被修改时的编辑器状态，长文档里内存随编辑过的段落数增长。

- Start each layout of a multi-section document from the page-number text of the previous one, so typing no longer lays out sections with page-dependent fields twice when the page numbers stay the same.

  多分节文档每次排版从上一次的页码文字起步；页码没变时，含页码类域的节不再每次按键排两遍。

- Typing after pressing Enter earlier in a long section no longer costs more than typing before it: paragraphs whose index changed keep their layout signature and their text paint commands instead of rebuilding them on every keystroke.

  在长分节里先回车、再在其后打字，不再比回车前更慢：下标变过的段落保留排版签名和文字绘制命令，不再每次按键重建。

- Building the document-level anchor, capability, flow-gap and table hit-target lists no longer walks every paragraph of a long section on each keystroke; only children that can contribute are visited, and the list of those children is carried over from the previous frame.

  每次按键生成文档级的锚点、源能力、排除缺口与表格命中目标清单时，不再遍历长分节的每个段落：只访问可能有贡献的子级，这份下标表从上一帧沿用。

- Projecting the visible pages of a long section finds the paragraphs on those pages by position instead of testing every paragraph, so typing anywhere in a long document costs about the same as typing at its end.

  投影长分节的可见页时，按位置直接找到这些页上的段落，不再逐个判断每个段落；在长文档任意位置输入的耗时与在文末输入基本相同。

- Paragraphs now honour Word's "Don't add space between paragraphs of the same style": the setting is read from direct formatting and from styles such as List Paragraph, a contextual paragraph drops its spacing toward a neighbour of the same style, and the Paragraph panel offers the checkbox. List items imported from Word no longer show the style's space between them.

  段落支持 Word 的“不在相同样式的段落间增加间距”：从直接格式和“列表段落”等样式读取该设置，开启后与相同样式的相邻段落之间不计本段朝向对方一侧的段距；段落面板提供对应复选框。从 Word 导入的列表项之间不再出现样式规定的段距。

- Display the supported shapes and text of retained Word drawing groups at their original anchor and keep the native group on export. Inherit shape text color from the drawing theme while honoring paragraph and run formatting.

  Classic 按原锚点显示 Word 组合绘图中可解析的形状和文字，导出时保留原生组合。形状内文字继承绘图主题默认色，并尊重段落和字符的显式格式。

- Word documents now lay out Chinese, Japanese and Korean fonts with Word's single-line height, 1.3 times the font's own height, so pages break where Word breaks them. A full-width closing mark such as "。" or "，" may also extend past the end of a line instead of pulling the previous character onto the next line, unless the paragraph turns `overflowPunct` off.

  Word 文档中的中日韩字体按 Word 的单倍行高排版，即字体自身高度的 1.3 倍，分页位置与 Word 一致。“。”“，”等全角收尾标点可以伸出行尾，不再把前一个字一起带到下一行；段落关闭 `overflowPunct` 时保持原来的换行方式。

- Flow ordinary text through fixed-size linked Word text boxes using each frame's width. DOCX exports retain one text story and the native links between frames.

  Word 链接文本框里的普通文字按各固定框的宽度接续排版。导出 DOCX 时保留一份正文及框之间的原生链接。

- Word page borders now display: a section's borders draw around its pages, measured from the sheet edge or from the text, on all pages, the first page only or every page but the first, behind or with the page's printed rules, in Canvas and SVG alike. They are read as section properties and written back with their source spelling; documents saved with the earlier preserved envelope still export it. Paragraph and page borders share one stroke geometry. A paragraph's empty section properties now count as a section break when comparing round trips.

  支持显示 Word 页面边框：节的边框绘制在其页面四周，可从纸张边缘或正文起算，可显示于所有页、仅首页或首页以外的页，位于正文之下或与页面分隔线同层，Canvas 与 SVG 一致。页面边框作为节属性读取并按源写法写回；以旧的原文记录保存的文档仍可导出。段落边框与页面边框共用同一套线条几何。比较往返结果时，段落中的空节属性视为分节符。

- Word text frames and drop caps now lay out: a framed paragraph leaves the text flow, sits at its frame's width and position, and the following text wraps around it or, for frames that allow no text beside them, continues below. Frames are read from direct formatting and styles and written back with their source spelling; inside table cells they stay in the cell's text, as in Word.

  支持 Word 文本框架与首字下沉：带框架的段落离开正文，按框架的宽度和位置排版，后面的文字从旁边绕过；不允许旁边有文字的框架让正文从其下方继续。框架从直接格式与样式读取，并按源写法写回；表格单元格里的框架段落与 Word 一样按普通段落排版。

- Text can be raised or lowered by a number of points, as Word's Font › Position does: the value is read from and written to DOCX, the run is drawn at the offset and a large raise or lowering makes room in the line, the Text panel offers a Position field, and tracked formatting changes record and describe it.

  文字支持按磅提升或降低，与 Word“字体 → 位置”一致：DOCX 读写该设置，绘制时按偏移移动文字，偏移较大时行高随之增加；文本面板提供“位置”输入，格式修订会记录并在审阅中显示。

- Respect explicit cell widths during table AutoFit. Keep measured minimum widths and recalculate retained tracks when width properties change.

  表格自动适应时考虑显式单元格宽度，保留内容需要的最小空间，并在宽度属性变化时重新计算网格。

## 0.0.3

## 0.0.2

### Patch Changes

- While an IME composition or presentation overlay is shown, `coordsAtPos` and `posAtCoords` now take and return positions of the committed document, so collaborator carets and other anchors after the composition no longer drift by the length of the preedit text. Frames expose the mapping as `canonicalPositionMapping`.

  输入法组字或展示覆盖层显示期间，`coordsAtPos` 与 `posAtCoords` 按已提交文档的位置收发，协作者光标等位于组字之后的锚点不再偏移预编辑文字的长度。帧通过 `canonicalPositionMapping` 提供这份位置映射。

- Convert automatic legacy DOC footnotes and endnotes with rich author content, connected part graphs and document-wide allocation budgets. Keep optional story refusals explicit and prevent orphaned notes. Preserve table cell paint when auxiliary stories receive page-local geometry identities.

  转换旧版 DOC 的自动脚注尾注，保留富正文、完整部件引用图和整文档分配预算。明确报告可选故事拒绝并避免孤立注释。修复辅助故事生成页面几何身份时表格单元格文字未绘制的问题。

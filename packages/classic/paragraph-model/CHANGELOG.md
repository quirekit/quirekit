# @quirekit/classic-paragraph-model

## 0.5.4

## 0.5.3

## 0.5.2

### Patch Changes

- Excerpts that follow their source are no longer treated as something a person pasted. Content with fields inside tracked changes, or fields whose results hold more than text, can now be placed, refreshed and unlinked, and its fields get numbers of their own. Locked controls the excerpt brought no longer stop it from being refreshed or unlinked, while an excerpt inside a control the user locked, or in a protected document, is still refused. Asterisks and underscores in the text stay as they are, and a refused change says why: `protected`, `locked` or `refused`. Programs can mark content they bring from another document with `setQuireDocumentTransfer`.

  跟随来源的引用不再当作用户粘贴处理。修订里有域、或域结果不只是文字的内容，现在也能放入、刷新和断开，域会换上新编号。引用自带的锁住的控件不再妨碍刷新和断开；引用放在用户锁住的控件里、或文档受保护时仍会拒绝。正文里的星号和下划线保持原样，拒绝时会说明原因：`protected`、`locked` 或 `refused`。程序从另一篇文档带入内容时，可以用 `setQuireDocumentTransfer` 标记。

## 0.5.1

### Patch Changes

- Content pasted from another Word document brings the paragraph, character and table styles it uses, with the styles they are based on and their numbering. Where the document already has a style of the same name, the content takes that style's look. DOCX export now also writes the numbering that belongs to a new style.

  从另一篇 Word 文档粘贴内容时，会一并带来所用的段落、字符和表格样式，以及它们基于的样式和自带的编号；文档已有同名样式时，内容采用文档自己的样式。导出 DOCX 时，新样式自带的编号也会写入文件。

- Word documents can reuse content from one another. `readWordExcerpt` takes blocks or a heading with everything under it, and `insertWordExcerpt` puts them into another document with their styles, lists and notes. Linked content can be updated in place with `updateWordExcerpt` or turned into ordinary content with `unlinkWordExcerpt`, each as one undo step. It takes the document's styles or keeps its own look. The functions also run on a server through `@quirekit/classic-docx/headless`.

  Word 文档之间可以互相引用内容。`readWordExcerpt` 取出若干段落，或一个标题和它下面的全部内容；`insertWordExcerpt` 把它们连同样式、编号和脚注放进另一篇文档。引用的内容可以用 `updateWordExcerpt` 原处更新，也可以用 `unlinkWordExcerpt` 断开成普通内容，各算一次撤销；格式可以跟随所在文档，也可以保持来源原样。服务端从 `@quirekit/classic-docx/headless` 使用同一组接口。

- Classic now preserves the DOCX setting for underlining trailing spaces. Visible underlined blanks fit within the line when text is right-aligned, centered or justified. Turning off trailing underlines keeps the spaces editable.

  Classic 现在会保留 DOCX 的行尾空格下划线设置。右对齐、居中和两端对齐时，可见的填空线会计入行宽。关闭行尾下划线后，空格仍可编辑。

## 0.5.0

### Patch Changes

- Cutting or copying all of a bookmark's text now takes the bookmark along, also when it was selected with the keyboard or a double click.

  剪切或复制书签的全部文字时，书签会一起带走；用键盘或双击选中文字时也一样。

- Heading shortcuts, the `#` Markdown shortcut and AI heading edits now apply the document's own heading styles, so headings added to a Chinese Word document match its existing headings and export with the same style.

  标题快捷键、`#` Markdown 快捷输入和 AI 设标题现在使用文档自带的标题样式；在中文 Word 文档里新加的标题与原有标题一致，导出时也是同一个样式。

- Paragraph and page borders with a medium or large gap between thin and thick lines are now drawn as two or three lines instead of one.

  段落边框和页面边框的六种中间距、大间距粗细线现在画成两条或三条线，不再合成一条。

- Footnotes, text boxes, comments, lists and prompts are copied, pasted and removed by one mechanism, which extensions join with `addWordResources()`. In a protected document, footnotes, text boxes and comments can now be pasted into an editable range. An extension listed by several others is installed once.

  脚注、文本框、批注、列表和占位提示的复制、粘贴、清理改由同一套机制处理，扩展用 `addWordResources()` 登记。限制编辑的文档里，可编辑区域现在能粘贴脚注、文本框和批注。多个扩展列出同一个扩展时只安装一次。

- A pasted copy of a footnote, endnote or comment that holds a text box now gets the text of the box, as saving to DOCX does, instead of the box. An extension can change what comes with pasted content before it is read, with the editor prop `quireClipboardPastedResources`.

  复制里面有文本框的脚注、尾注或批注，粘贴后新的一份只留框里的文字，和存成 DOCX 的结果一致。扩展可以用编辑器属性 `quireClipboardPastedResources`，在粘贴内容带来的数据被读取之前先改写它。

- Copied and cut charts can be pasted, with the text beside them. Each copy has data of its own, also when the chart came from a file. A chart whose data did not come along is left out with a message, and the rest is pasted.

  图表复制、剪切后可以粘贴，旁边的文字也一起贴上。每个副本有自己的数据，从文件读入的图表也一样。没带来数据的图表会略过并提示，其余内容照贴。

- With track changes on, changing the data or look of a chart one has just inserted goes into that insertion, for people and AI alike: people no longer see a notice that the change was not recorded, and AI no longer asks for approval and writes the chart directly. Accepting leaves the changed chart; rejecting leaves neither the chart nor its data. Existing charts and charts someone else inserted keep the present rule.

  开着修订改自己刚插入的图表（数据或样式），改动并入那次插入，人和 AI 一样：人不再看到“没有记修订”的提示，AI 也不再先问再直接写。接受后留下改过的图表，拒绝后图表和它的数据都没有。改已有的图表、别人插入还没处理的图表，规则不变。

- Legacy .doc files keep the text frames of their paragraphs: page numbers at the outside edge of the page, envelope addresses, drop caps and side notes are converted with their position, size and wrapping. Tables placed by a frame no longer have its horizontal and vertical distances swapped.

  旧版 .doc 保留段落的图文框：放在页面外侧的页码、信封地址、首字下沉和侧栏文字，转换后带着位置、大小和环绕方式。由图文框定位的表格，左右间距和上下间距不再弄反。

- Keep linked text boxes a whole chain when one is deleted: the text goes to the next box, the order closes up, and a box left alone becomes an ordinary one. This also holds when a tracked deletion is accepted, on undo, and when two people delete different boxes at the same time.

  删掉链接文本框中的一个时保持整条链：正文交给下一个框，次序接上，只剩一个框时变成普通文本框。接受删除修订、撤销，以及两人同时删除不同的框时也一样。

- Changing one indent in the Paragraph panel for several selected paragraphs now changes only that indent; their other indents stay as they were. `setWordParagraphIndentation` accepts `fields` to write only the named indents.

  选中多个缩进不同的段落、在“段落”面板只改一项缩进时，只改这一项，其余缩进保持各段原值；`setWordParagraphIndentation` 新增 `fields`，只写入列出的缩进项。

- A whole document copied with Select All now pastes with its formatting instead of as plain text: its fields in notes and text boxes get new identities, its sections go in as sections of their own with their headers and footers, and a section pasted where its header is still the same keeps sharing it.

  全选复制整篇文档后粘贴不再只剩纯文字：脚注和文本框里的域换新编号，各节作为独立的节放入并带上页眉页脚；粘贴回页眉未变的文档时，节继续共用原来的页眉页脚。

- Captions, headings and bookmarked text with a comment or an editable region in them can be used again by cross-references, tables of figures, style references and calculations. Copying only one end of a bookmark, comment or field copies its text without the broken half.

  题注、标题和书签文字里有批注或可编辑区域时，交叉引用、图表目录、样式引用和计算能正常读到文字。只复制到书签、批注或域的一端时，只带走文字，不再带走半截标记。

- Extensions register what tracked changes need to know of their data: a property socket names the key its former value is kept under, `kept` lists keys that hold what a file wrote, and `paragraphMarkFormat` says where paragraphs keep the formatting of their mark. Paragraphs, numbering and the DOCX layer register theirs, and core exports `QUIRE_BLOCK_ID_ATTRIBUTE`.

  扩展自己登记修订需要知道的数据：属性插座写明旧值存在哪个键下，`kept` 列出存文件原样内容的键，`paragraphMarkFormat` 说明段落标记的格式存在哪里。段落、编号和 DOCX 读写层各自登记，core 导出 `QUIRE_BLOCK_ID_ATTRIBUTE`。

- The tables of notes, comments and content-control placeholders (`wordNoteRegistry`, `wordCommentRegistry`, `wordContentControlGlossary`) are empty rather than `null` when nothing is in them, also after the last entry goes. When one person deletes or undoes the only footnote, comment or placeholder while another adds one, the new one is no longer refused or left without its text. Saved DOCX files are unchanged.

  脚注尾注、批注、内容控件占位文字的登记表（`wordNoteRegistry`、`wordCommentRegistry`、`wordContentControlGlossary`）没有条目时是空表，不再是 `null`，删掉最后一条后也一样。一人删除或撤销唯一的脚注、批注或占位文字，另一人同时新加一条时，新加的不再被拒绝，也不再丢内容。存出的 DOCX 不变。

- Indents set in characters are as wide as in Word: left and right indents count in the size of the default paragraph style, the first line and hanging amount in the size of the first text. Paragraphs that only say "zero characters" keep the indent of their list or style instead of losing it.

  按“字符”设置的缩进与 Word 一样宽：左右缩进按默认段落样式的字号算，首行与悬挂按段首文字的字号算。只写了“0 字符”的段落沿用编号或样式的缩进，不再被清掉。

- Letters are kerned only where the document turns kerning on, adjacent full-width punctuation is squeezed only in kerned text, a line gives up at most 0.59 of a character to keep its last mark, and spaces beside Chinese text are half a character wide when the document balances full-width and half-width characters. Line breaks in imported Word documents move accordingly.

  只有文档开启了字距调整的文字才调整西文字距、挤压相邻全角标点；一行最多让出 0.59 个字宽来收进行末标点；文档开启“平衡全角半角字符宽度”时，中文旁的空格为半个汉字宽。导入的 Word 文档换行位置随之变化。

- Lines in Word documents are as tall as in Word, and text sits at Word's height in them: Western line heights are no longer rounded to whole pixels, the extra space of multiple line spacing goes below the text and that of a minimum above it, only the lines of a paragraph that hold larger text take more grid lines, and documents that leave out the fonts' line gap are laid out without it.

  Word 文档的行高和文字在行里的高低与 Word 一致：西文行高不再取整到像素；倍数行距多出的空间放在字下，最小值行距多出的空间放在字上；有行网格时，一段里只有含大字的那几行多占格；文档设置“行高不含行间空隙”时按该设置排版。

- Follow Word in three places where styles are used. The style box lists every visible quick style of the document, including custom ones. A style can no longer be renamed to the name of another. Enter at the end of a heading starts the paragraph in the heading's next style instead of always in body text. `defaultWordStyleSelectorHeadingLevels` is removed.

  样式的三处做法改为与 Word 一致。样式框列出文档里全部可见的快速样式，包括自定义样式；样式不能再改成与别的样式同名；在标题末尾按回车，新段落用该标题的后续段落样式，不再一律变成正文。`defaultWordStyleSelectorHeadingLevels` 已移除。

## 0.4.0

### Patch Changes

- Space before and after a paragraph set in lines now matches Word: one line is the section's document grid pitch, or 12pt without a grid, whatever the paragraph's font size and line spacing. Documents with large headings or multiple line spacing may take fewer pages.

  以「行」为单位的段前、段后间距与 Word 一致：一行等于本节的网格行距，没有网格时是 12 磅，不再随字号和行距变大。有大标题或倍数行距的文档页数可能减少。

- List numbers pick a font for each character from the Latin, East Asian, and complex-script fonts as Word does, so a Chinese number such as “五、” uses the paragraph's East Asian font instead of its Latin font; paragraph marks keep all three script fonts and the font hint.

  编号按 Word 规则逐字选择西文、东亚或复杂文字字体，“五、”等中文编号使用段落的中文字体而不再使用西文字体；段落标记保留三种文种字体和字体提示。

- Word documents now keep the first paragraph's space before at the top of the document and of each new section, fit a body line at the page end by its text so multiple line spacing may run into the bottom margin, and size lines as Word does: spaces and the paragraph mark no longer enlarge a line with text, and an image-only line ends at the image's bottom. Headers holding only a picture no longer push the body down, and pages break where Word breaks them.

  Word 文档的文档开头和每节开头首段保留段前距；正文行在页尾按文字底判断能否放下，多倍行距的额外空白可以伸进下边距；行高按 Word 计算：有文字的行不再被空格和段落标记撑高，只有图片的行在图片底部结束。只有图片的页眉不再把正文往下推，分页位置与 Word 一致。

- Paragraphs with automatic spacing before or after (`w:beforeAutospacing`/`w:afterAutospacing`, common in documents converted from HTML) now get Word's 14pt instead of the numeric value next to the switch, dropping to zero at the start of a container, at the end of a table cell and between items of the same list, so such documents paginate like Word.

  段前、段后设为“自动”的段落（`w:beforeAutospacing`/`w:afterAutospacing`，HTML 转换的文档里很常见）改按 Word 的 14pt 排版，不再使用开关旁边的数值；在容器开头、表格单元格末尾以及同一列表的相邻项之间取 0，这类文档的分页与 Word 一致。

## 0.3.3

### Patch Changes

- The Chinese typography section of the paragraph settings now sets punctuation compression for the whole document (don't compress, compress punctuation only, or compress punctuation and Japanese kana), saved as Word's character spacing control.

  段落设置的“中文排版”区新增“全文标点压缩”，可选不压缩、只压缩标点符号、压缩标点符号和日文假名，保存为 Word 的字符间距控制。

- A drop cap now also indents the body line that starts exactly at its bottom, as Word does, so a three-line drop cap on a document grid indents four lines.

  首字下沉现在与 Word 一样，也让起点恰好在框底的正文行缩进，因此行网格文档中下沉 3 行会缩进 4 行正文。

## 0.3.2

### Patch Changes

- Adjacent full-width punctuation in Word documents is now compressed as Word does: a stop or closing bracket followed by another mark, such as "。」" or "》（", keeps only one full-width blank between them, and two opening brackets in a row are tightened the same way.

  Word 文档中相邻的全角标点现在按 Word 的方式挤压：句读或后括号后面紧跟另一个标点（如“。」”“》（”）时两者之间只留一个全角空白，连续的前括号也同样收紧。

- Double paragraph and page borders now draw as two lines of the set width with an equal gap, as in Word, instead of two hairlines; triple and small-gap thin-thick borders also draw their lines, so a thin-thick page border shows a thick outer and thin inner line on every side.

  段落与页面的双线边框按 Word 方式画成两条设定宽度的线、中间留等宽间隙，不再是两条细线；三线和小间距粗细线边框也会画出各自的线条，粗细线页面边框四边都是外粗内细。

- Decimal tab stops now line up numbers on their decimal point, with whole numbers ending at the stop, and middle-dot tab leaders are drawn, as in Word. Paragraphs with these tabs previously ignored all of their tab stops.

  小数点对齐制表位现在按小数点对齐数字，没有小数点的整数末尾对齐到制表位；中点前导符也会绘制，与 Word 一致。此前带这两种设置的段落会忽略全部制表位。

- The custom numbering dialog can now add, move or remove a level's "Add tab stop at" position, and the tab stops dialog can set the document's default tab interval, both as Word stores them. The default numbering layout policy is unchanged.

  自定义编号对话框现在可以逐级添加、移动或移除“制表位添加位置”，制表位对话框可以设置整篇文档的默认制表位，两者都按 Word 的数据写入。默认的编号排版策略不变。

- Classic can now remove only direct formatting, as Word's Ctrl+Space and Ctrl+Q do: the new `resetCharacterFormatting()` and `resetParagraphFormatting()` commands keep paragraph styles such as Heading 1, while Clear formatting still matches Word's Clear All Formatting. Both are bound to Ctrl+Space and Ctrl+Q and appear in the text context menu under Clear formatting.

  Classic 现在可以像 Word 的 Ctrl+Space 与 Ctrl+Q 一样只去掉直接格式：新命令 `resetCharacterFormatting()` 与 `resetParagraphFormatting()` 保留标题 1 等段落样式，“清除格式”仍对应 Word 的“清除所有格式”。两条命令绑定 Ctrl+Space 与 Ctrl+Q，并出现在文本右键菜单的“清除格式”子菜单中。

- Table cells in Word 2003–2010 compatibility documents that set "adjust line height to grid height in the table" now follow the section line grid, so their rows are as tall as in Word. The paragraph model now decides whether table-cell paragraphs use the grid.

  在 Word 2003–2010 兼容模式下勾选了“调整表格中的行高以适应网格高度”的文档，表格单元格现在按节的行网格排版，行高与 Word 一致。单元格段落是否参与网格改由段落模型决定。

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The AI assistant can set hidden text, outline, shadow, emboss and engrave effects, complex-script fonts, sizes, bold and italic, paragraph tab stops and East Asian line-layout switches.

  AI 助手可以设置隐藏文字、空心、阴影、阳文和阴文效果，复杂文种的字体、字号、加粗与倾斜，以及段落制表位和中文版式开关。

- The AI assistant can change text case, add or remove phonetic guides, set drop caps with their lines, font and distance, and read, create, change and apply character styles by name.

  AI 助手可以更改大小写、添加或删除拼音指南、按行数、字体和距离设置首字下沉，并按名称读取、新建、修改和套用字符样式。

- Sections can show line numbers and place their text vertically on the page as in Word: line numbers restart on each page or section or run through the document, show every Nth line from any start and can be left out for single paragraphs; text can be centered, bottom-aligned or justified between the margins. Both paint in Canvas and SVG, are set from the Page tab, the paragraph settings or the AI, and round-trip through DOCX.

  分节可以像 Word 一样显示行号并设置页面垂直对齐：行号可每页、每节重新编号或全文连续，可从任意数字开始、每隔几行显示，并可让单个段落不参与编号；正文可在上下页边距之间居中、底端对齐或两端对齐。两者在 Canvas 与 SVG 中显示，可从“页面”功能区、段落设置或 AI 设置，并经 DOCX 往返。

- A page break that ends a paragraph keeps the paragraph mark on its own line as in Word, so the next page starts with the next paragraph instead of an empty line; the document's last paragraph and documents that set the Word 2010 page break compatibility option still move the mark to the new page.

  段末分页符的段落标记与 Word 一样留在分页符那一行，下一页从下一段开始，不再多出一个空行；全文最后一段，以及设置了 Word 2010 分页兼容项的文档，段落标记仍落到新的一页。

## 0.1.0

### Patch Changes

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- Honor Word's trailing-space wrapping setting and fit Chinese punctuation on tight lines in Classic and its fixed-layout exports. Show the configured page margins when a header or footer occupies part of the text area.

  Classic 和固定版式导出遵循 Word 的行尾空格换行设置，在行宽不足时压缩中文标点空白。页眉或页脚占用正文空间时，编辑器角标显示文档设置的页边距。

- Paragraph formatting is now stored without its unset fields, through one shared normalization used by import, every formatting command and tracked paragraph-property changes. Documents get smaller, formatting reads the same, and changes tracked on paragraphs saved in the earlier form still compare correctly.

  段落格式改为不保存未设置的字段，导入、各格式命令和段落属性修订都经同一个归一化函数。文档更小，格式读取结果不变；按旧格式保存的段落在修订中仍能正确比较。

- Drop caps, text frames and page borders can now be set in the editor. Insert > Drop cap drops or hangs the first letter of a paragraph with a chosen font, number of lines and distance, as Word and WPS do, and a hung letter now sits in the margin. The paragraph settings put paragraphs in a text frame and set its width, position, distance and wrapping. Page > Page borders draws a border around a section's pages with a chosen line, width, color, distance and pages.

  首字下沉、文本框架与页面边框现在可以在编辑器中设置。“插入 → 首字下沉”可像 Word 和 WPS 一样让段落首字下沉或悬挂，并选择字体、下沉行数和距正文，悬挂的首字现在位于页边距中。段落设置可将段落放入文本框架，并设置宽度、位置、距正文和环绕方式。“页面 → 页面边框”可为节的页面添加边框，并选择线型、宽度、颜色、距离和应用的页面。

- Consecutive paragraphs with the same borders and side indents now form one bordered box, as in Word: the top border closes only the first paragraph, the bottom border only the last, the sides and shading run through the spacing between them, and a between border is drawn between paragraphs. Consecutive shaded paragraphs with the same indents also fill the spacing between them.

  边框与左右缩进相同的相邻段落与 Word 一样合成一个框：上边框只在首段、下边框只在末段，左右边框与底纹连续穿过段间距，设置了段间框线时画在段与段之间。缩进相同、只有底纹的相邻段落，底纹同样填满段间距。

- Paragraphs now honour Word's "Don't add space between paragraphs of the same style": the setting is read from direct formatting and from styles such as List Paragraph, a contextual paragraph drops its spacing toward a neighbour of the same style, and the Paragraph panel offers the checkbox. List items imported from Word no longer show the style's space between them.

  段落支持 Word 的“不在相同样式的段落间增加间距”：从直接格式和“列表段落”等样式读取该设置，开启后与相同样式的相邻段落之间不计本段朝向对方一侧的段距；段落面板提供对应复选框。从 Word 导入的列表项之间不再出现样式规定的段距。

- Word documents now lay out Chinese, Japanese and Korean fonts with Word's single-line height, 1.3 times the font's own height, so pages break where Word breaks them. A full-width closing mark such as "。" or "，" may also extend past the end of a line instead of pulling the previous character onto the next line, unless the paragraph turns `overflowPunct` off.

  Word 文档中的中日韩字体按 Word 的单倍行高排版，即字体自身高度的 1.3 倍，分页位置与 Word 一致。“。”“，”等全角收尾标点可以伸出行尾，不再把前一个字一起带到下一行；段落关闭 `overflowPunct` 时保持原来的换行方式。

- Word text frames and drop caps now lay out: a framed paragraph leaves the text flow, sits at its frame's width and position, and the following text wraps around it or, for frames that allow no text beside them, continues below. Frames are read from direct formatting and styles and written back with their source spelling; inside table cells they stay in the cell's text, as in Word.

  支持 Word 文本框架与首字下沉：带框架的段落离开正文，按框架的宽度和位置排版，后面的文字从旁边绕过；不允许旁边有文字的框架让正文从其下方继续。框架从直接格式与样式读取，并按源写法写回；表格单元格里的框架段落与 Word 一样按普通段落排版。

- Keep hanging paragraphs at their intended first and following line positions when opening legacy Word and DOCX files. Logical start and end indents, explicit zero overrides, and paired character-based hanging indents survive editing and DOCX export.

  修复打开 DOC 和 DOCX 时悬挂段落首行越出版心的问题。逻辑起止缩进、覆盖继承的显式零值及成对的字符悬挂缩进在编辑和导出 DOCX 后保留。

- Paragraphs now honour Word's text alignment for characters of different sizes on one line: top, centred and bottom alignment place each run within the line's text instead of on the shared baseline, the setting is read from direct formatting and styles and written back, and the Paragraph panel's Chinese typography group offers it.

  段落支持 Word 的“文本对齐方式”：同一行中大小不同的文字可按顶端、居中、底端对齐，不再一律对齐基线；该设置从直接格式与样式读取并写回，段落面板“中文排版”提供选择。

## 0.0.3

## 0.0.2

### Patch Changes

- Preserve legacy Word document default tab intervals through DOCX and LitAST, and consume them in Classic ordinary text after explicit stops and across hanging indents. Keep plain paragraphs on their existing layout path and share the validated default with numbering.

  保留旧版 Word 文档默认制表间隔并贯通 DOCX、LitAST 与 Classic 普通文字布局，超过显式位置后继续默认网格，悬挂首行优先到缩进边缘；无 Tab 段落保留原布局路径，编号共享同一有效缺省值。

- Merge paragraph tab stops across style and direct formatting by position, consume explicit clear instructions without disabling the document grid, and retain each original layer for editing and DOCX round trips. Keep unsupported list tabs in canonical data without guessing their layout. Remove the obsolete legacy DOC inheritance warning while preserving unsupported-format diagnostics.

  按位置合并样式与直接格式的段落制表位，消费明确清除指令而不关闭文档默认网格，并保留各原始层用于编辑与 DOCX 往返。未支持的列表制表位保存在规范数据中，不猜测其布局。移除已解决的旧版 DOC 继承限制诊断，继续报告未支持格式。

# @quirekit/lit-docx-contract

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Classic now preserves the DOCX setting for underlining trailing spaces. Visible underlined blanks fit within the line when text is right-aligned, centered or justified. Turning off trailing underlines keeps the spaces editable.

  Classic 现在会保留 DOCX 的行尾空格下划线设置。右对齐、居中和两端对齐时，可见的填空线会计入行宽。关闭行尾下划线后，空格仍可编辑。

## 0.5.0

### Patch Changes

- With track changes on, deleting a table row another reviewer inserted and nobody has decided yet now records the deletion and keeps their insertion, saved as `w:ins` followed by `w:del` in the row properties. Rows Word saved that way open as a pending deletion over a pending insertion instead of an unmarked row. Rejecting only the deletion leaves the insertion pending; rejecting everything removes the row.

  开着修订删除别人插入、还没决定的表格行时，记成删除并保留原来的插入，存盘时行属性里先写 `w:ins` 再写 `w:del`；以前删不掉。Word 这样存的行打开后也是“插入后又删除”，不再变成没有修订的普通行。只拒绝删除时插入仍待决定，全部拒绝时这一行去掉。

- Remove the column fields from LitAST cell insertion, deletion and merge records: each cell mark carries only who made it and when, as `w:cellIns`, `w:cellDel` and `w:cellMerge` do.

  去掉 LitAST 单元格插入、删除、合并记录里的列字段：每格的标记只带作者和时间，与 `w:cellIns`、`w:cellDel`、`w:cellMerge` 一致。

- A footnote or endnote whose number is not in front of its text, such as "(1) See chapter 2", keeps the number where it is and with its own format, on the page and in the saved DOCX. Such notes used to be saved as "1() See chapter 2". Text pasted into another note comes without its number, so each note keeps its own. Notes with the number in front, and documents saved before, look and save as they did.

  注号不在最前面的脚注和尾注，例如“(1) 见第二章”，注号会留在原位并保留自己的格式，页面显示和保存的 DOCX 都是如此；以前会存成“1() 见第二章”。把这样的文字贴进另一条注释时只带文字，不带注号，每条注释都保留自己的注号。注号在最前面的注释，以及以前保存的文档，显示与保存都不变。

- Tracked changes other software leaves on numbering are listed and can be accepted or rejected. Rejecting a change of a list level restores its former indentation or number formatting in every list that uses the level. The marks `w:ins` and `w:numberingChange` among the numbering properties of a paragraph are listed too, and either decision takes them away, as in Word.

  别的软件留在编号上的修订现在会列出来，可以接受或拒绝。拒绝列表级别的改动，会在用到这一级的每个列表里恢复原来的缩进或编号文字格式。段落编号属性里的 `w:ins`、`w:numberingChange` 标记也会列出，接受、拒绝都只去掉标记，和 Word 一样。

- A Classic document no longer fails to save as DOCX because one part of it cannot be written. A change that has no Word form is saved as the document looks now, deleted content included, and everything else is saved as usual; numbering, notes, comments, headers and embedded parts that do not fit the document are repaired or left out one by one. The saving message says which kinds of changes were affected and how many, and the changes stay pending in the editor and in `.qdoc` files. When a file is opened, one damaged revision record no longer discards the others. Strict export still fails as before.

  Classic 文档不会再因为有一处写不出来就存不成 DOCX。没有 Word 写法的修订按现在的样子保存，删除的内容也会留下，其余照常写；对不上的编号、注释、批注、页眉页脚和附带部件逐条修补或略去。存盘后的提示会写明是哪类修订、几处；编辑器和 `.qdoc` 文件里的修订不受影响。打开文件时，一条修订记录坏了，也不会连带丢掉其他记录。严格导出仍和以前一样报错。

- Section attributes no longer accept `mirrorMargins` or the raw `_pgBordersRaw` envelope. Mirrored margins are read from and written to `meta.settings.mirrorMargins`, and page borders live in `pageBorders`.

  分节属性不再接受 `mirrorMargins` 和原文形式的 `_pgBordersRaw`。镜像页边距只读写 `meta.settings.mirrorMargins`，页面边框只用 `pageBorders`。

- A Format shape panel sets a shape's or text box's fill, outline and shadow. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, patterns, outline width, dash, compound type and transparency, and the shadow's color, blur, distance and angle. All eleven standard dashes are kept when a document is saved, and drawn with the standard lengths.

  新增“形状格式”面板，可以设置形状和文本框的填充、轮廓和阴影。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，图案，轮廓的粗细、线型、复合类型和透明度，阴影的颜色、模糊、距离和角度。标准的 11 种线型保存后不再变成别的线型，虚线长度按标准绘制。

- Read a deleted table cell that another reviewer inserted, whether Word wrote the insertion in the cell's former properties or beside the deletion: both changes are listed, accepting or rejecting everything removes the cell as Word does, and saving writes the insertion back into the former properties.

  读入别人插入、又被删掉的单元格：Word 把插入写在旧属性里或挨着删除写都能认出，两条修订都会列出，接受全部或拒绝全部都和 Word 一样去掉这一格，存盘时插入写回旧属性。

- Read a horizontal merge Word tracked as it is written: the widened cell's former properties and the deleted cells become their own records, so the merge is listed as one change, accepted and rejected as Word does, and saved with the ids the file had.

  横向合并按 Word 的写法读入：变宽格的旧属性和被删的格各成记录，合并列为一条修订，接受、拒绝与 Word 一致，存盘保留文件原有的编号。

- Read and save a tracked vertical merge through each cell's own record: every `w:cellMerge` becomes the former merge of its cell, so merges and splits Word wrote in part open as one change, and are decided and saved as Word has them.

  纵向合并改为每格各记一条旧值：每个 `w:cellMerge` 读成所在格合并前的状态，Word 只写了一部分格的合并与拆分也能作为一条修订打开、接受、拒绝和存盘，结果与 Word 一致。

- Text that one reviewer inserted and another deleted now opens struck through with its formatting, instead of turning the whole paragraph into plain text. Rejecting the deletion brings back the pending insertion, and saving writes both changes. Legacy DOC files keep both changes too. List numbers leave out referenced bullet levels, and levels without a number of their own keep their text, as in Word.

  一位审阅者插入、另一位又删除的文字，现在打开后带删除线并保留格式，不再让整段变成纯文字；拒绝删除后回到待处理的插入，保存时两种修订都写出。旧版 DOC 文件同样保留两种修订。列表编号引用项目符号级别时该处留空，自身没有数字的级别照常显示级别文字，与 Word 一致。

- Letters are kerned only where the document turns kerning on, adjacent full-width punctuation is squeezed only in kerned text, a line gives up at most 0.59 of a character to keep its last mark, and spaces beside Chinese text are half a character wide when the document balances full-width and half-width characters. Line breaks in imported Word documents move accordingly.

  只有文档开启了字距调整的文字才调整西文字距、挤压相邻全角标点；一行最多让出 0.59 个字宽来收进行末标点；文档开启“平衡全角半角字符宽度”时，中文旁的空格为半个汉字宽。导入的 Word 文档换行位置随之变化。

- Lines in Word documents are as tall as in Word, and text sits at Word's height in them: Western line heights are no longer rounded to whole pixels, the extra space of multiple line spacing goes below the text and that of a minimum above it, only the lines of a paragraph that hold larger text take more grid lines, and documents that leave out the fonts' line gap are laid out without it.

  Word 文档的行高和文字在行里的高低与 Word 一致：西文行高不再取整到像素；倍数行距多出的空间放在字下，最小值行距多出的空间放在字上；有行网格时，一段里只有含大字的那几行多占格；文档设置“行高不含行间空隙”时按该设置排版。

## 0.4.0

### Patch Changes

- Exported documents no longer trigger Word's "unreadable content" prompt when a content control holds something its type does not allow, such as a picture control whose picture was replaced by text. Such a control is written as a rich-text control with its content, title, tag, lock and data binding unchanged, and the export report names it.

  内容控件里的内容与类型不符时（例如图片控件里的图片换成了文字），导出的文档不再被 Word 提示“发现无法读取的内容”。这类控件改为富文本控件写出，内容、标题、标签、锁定和数据绑定不变，导出报告会指出是哪个控件。

- Types now describe picture watermarks and the attributes of phonetic-guide nodes. Text watermark fields that a document may leave out, such as opacity and rotation, are optional.

  类型声明补上了图片水印和拼音节点的属性。文字水印中文档可能省略的字段（如不透明度、旋转角度）改为可选。

- Pictures now read and write Word online video properties (`webVideoPr` on the picture), so online videos inserted in Word survive opening and saving.

  图片现在会读写 Word 联机视频属性（图片上的 `webVideoPr`），在 Word 中插入的联机视频打开再保存后不再丢失。

## 0.3.3

## 0.3.2

### Patch Changes

- Custom margins now set the binding gutter and its position, as Word's Page Setup does: the gutter width goes to `w:pgMar/@w:gutter`, and a gutter at the top is read from and written to the document's `w:gutterAtTop` setting and moves the body down by the gutter width. The new `setWordSectionGutter()` command applies both in one step.

  自定义页边距现在可以像 Word 页面设置一样设置装订线和装订线位置：装订线宽度写入 `w:pgMar/@w:gutter`，装订线靠上时读写文档设置 `w:gutterAtTop`，正文按装订线宽度下移。新命令 `setWordSectionGutter()` 一次完成两项设置。

- Bullets written in the Symbol or Wingdings font and picture bullets now display as in Word instead of missing-glyph boxes. Symbol dots, Wingdings arrows, squares and check marks show as their Unicode equivalents, and picture bullets show their image scaled with the marker font size. The original font, character and picture are kept on export.

  用 Symbol 或 Wingdings 字体写的项目符号以及图片项目符号现在与 Word 显示一致，不再是缺字方框：Symbol 圆点、Wingdings 箭头、方块和对勾显示为对应的 Unicode 字符，图片项目符号按编号字号缩放显示图片。导出时保留原字体、原字符和图片。

- Table cells in Word 2003–2010 compatibility documents that set "adjust line height to grid height in the table" now follow the section line grid, so their rows are as tall as in Word. The paragraph model now decides whether table-cell paragraphs use the grid.

  在 Word 2003–2010 兼容模式下勾选了“调整表格中的行高以适应网格高度”的文档，表格单元格现在按节的行网格排版，行高与 Word 一致。单元格段落是否参与网格改由段落模型决定。

## 0.3.1

## 0.3.0

### Patch Changes

- Footnotes can sit below the text instead of at the page bottom, and endnotes can follow each section instead of the whole document, as Word lays them out. The Footnotes and endnotes panel, the note numbering command and the AI command set the location, and DOCX keeps it both ways.

  脚注可以紧跟正文排在文字下方，尾注可以排在每节结尾，排版与 Word 一致。“脚注和尾注”面板、注释编号命令与 AI 命令都可以设置位置，DOCX 导入导出保留该设置。

## 0.2.1

## 0.2.0

### Patch Changes

- Unedited Word documents keep two more details on export: a horizontal rule keeps its source paragraph style, alignment and indents instead of taking the QuireKit rule style, and a form field's name bookmark stays inside the field code, right after the field's begin marker. Range markers record the new `field-code` placement for consumers that carry them.

  未编辑的 Word 文档导出时再保留两处细节：水平线保留源段落的样式、对齐和缩进，不再套用 QuireKit 水平线样式；表单域的名称书签留在域代码内、紧跟域起始标记之后。范围标记新增 `field-code` 位置取值，供保存标记位置的使用方往返。

## 0.1.0

### Patch Changes

- Honor Word's trailing-space wrapping setting and fit Chinese punctuation on tight lines in Classic and its fixed-layout exports. Show the configured page margins when a header or footer occupies part of the text area.

  Classic 和固定版式导出遵循 Word 的行尾空格换行设置，在行宽不足时压缩中文标点空白。页眉或页脚占用正文空间时，编辑器角标显示文档设置的页边距。

- Twip and half-point measures now read the decimal and universal forms the ISO/IEC 29500 Transitional schema allows (such as `1.5` or `2cm`), so a run spacing written in centimetres no longer breaks export. Unedited property attributes keep the exact form the source wrote, boolean attributes compare by their schema type, a run colour that holds only a theme colour is written with its required value, and comment reference runs keep the source's run properties.

  缇与半磅度量改为接受 ISO/IEC 29500 Transitional schema 允许的小数与通用度量写法（如 `1.5`、`2cm`），以厘米写的字符间距不再导致导出失败。未编辑的属性按源文件原有写法写回，布尔属性按 schema 类型比较；只有主题色的文字颜色导出时补写必需的颜色值；批注引用 run 保留源文件的 run 属性。

- Open DOCX files using the actual main part and its local relationships. Preserve internal bookmark links in text and pictures and accept indentation between page border and linked textbox markup. Keep readable document content when known optional resources are missing, and report recovered or unavailable resources during import.

  按 DOCX 的实际主文档部件及其局部关系打开文件。保留文字和图片中的文内书签链接，接受页边框和链接文本框标签之间的排版空白。已识别的可选资源缺失时仍打开可读内容，并在导入报告中指出恢复或缺失的资源。

- Unedited Word round trips keep more source detail. Bookmark, comment and permission ranges that sit between blocks, between table cells or between table rows are written back where they stood, and a comment reference that stands apart from its range end is no longer written twice. Revisions keep Word's UTC timestamp (`w16du:dateUtc`), and a paragraph-property revision resolved in the editor is no longer replayed from the source. A list that restarts on its first paragraph keeps its own numbering instance, and a numbered paragraph that leaves its level implicit keeps doing so. Fields wholly inside a hyperlink stay inside it while a table of contents stays outside its entry links. An empty paragraph inside a bordered group is no longer read as a horizontal rule. Symbol runs keep their own font slots, note references use the styles part's reference style, soft and non-breaking hyphens are written back as Word characters, and run content the editor does not model, such as positional tabs and annotation marks, travels through the editor unchanged with its run properties.

  未编辑的 Word 往返保留更多原文细节。位于块之间、表格单元格之间或表格行之间的书签、批注与权限范围写回原处；与范围结束分开的批注引用不再重复写出。修订保留 Word 的 UTC 时间戳（`w16du:dateUtc`），在编辑器中已接受或拒绝的段落属性修订不再从原文写回。在首段就重新编号的列表沿用自己的编号实例，未写级别的编号段落保持不写。完全位于超链接内的域留在超链接内，目录域则留在各条目链接之外。带边框段落组中的空段落不再被识别为水平线。符号 run 保留自己的字体槽，脚注尾注引用使用样式部件中的引用样式，可选连字符与不间断连字符按 Word 字符写回，编辑器不建模的 run 内容（如位置制表符、批注标记）连同 run 属性原样经过编辑器。

- Save Word content controls after layout-neutral changes, store shared numbering revision state once, and export empty text boxes and valid table grids, shading colors, and content-control properties.

  保存 Word 内容控件时核对实际内容的语义，只保存一份共享编号修订状态，支持导出空文本框，并生成合规的表格网格、底纹颜色和内容控件属性。

- Word round trips now keep what the editor did not change through one mechanism. On import, each paragraph, run, section and picture container is regenerated from the model and its source is kept only when the two differ; on export, a three-way merge writes the source wherever the model is unchanged and replaces only changed fields, with attributes that form one field under ECMA-376 (a color and its theme color, a spacing value and its line count) replaced together. Consecutive content with the same link is written as one hyperlink that keeps its tooltip and history attributes, typed OOXML elements keep attributes outside their schema, picture drawing ids survive while they stay unique, and linked pictures are written back as external links instead of being dropped.

  Word 往返现在由同一套机制保留编辑器未改动的内容。导入时段落、run、节与图片容器都用模型重新生成一次，与源不同时才保留源；导出时三方合并在模型未变处写源、只替换改动的字段，按 ECMA-376 构成同一字段的属性（颜色与主题色、间距值与行数值）一起替换。相邻同链接的内容写成一个超链接并保留提示与历史属性，`CT_*` 元素保留 schema 之外的属性，图片绘图编号在仍唯一时保留，外部链接图片按外部链接写回而不再丢失。

- Opening large DOCX files allocates about a fifth less temporary memory and peaks lower. The styles part is parsed once for all readers in an import, OOXML structure parsing and namespace indexing no longer allocate per element, the authoring API is shared between converted nodes, and table-cell query products are copied once. Exported documents are unchanged.

  打开大型 DOCX 时的临时内存分配减少约五分之一，峰值更低。一次导入中样式部件只为各读取方解析一次；OOXML 结构解析与命名空间索引不再按元素分配；写作接口在各节点间共享；表格单元格的查询产品只复制一次。导出结果不变。

- Pictures now show, import and export their outline and fill. As in Word, the outline is drawn entirely outside the picture frame without changing layout, and the fill lies behind the image. DOCX reads and writes them in `pic:spPr`; frameless pictures export unchanged, and styles that cannot be represented are approximated with a warning.

  图片支持显示、导入和导出边框与填充。与 Word 一致，边框整条画在图片框外、不改变排版，填充位于图片下方。DOCX 在 `pic:spPr` 中读写；无边框图片的导出不变，无法表达的样式近似处理并给出警告。

- Word page borders now display: a section's borders draw around its pages, measured from the sheet edge or from the text, on all pages, the first page only or every page but the first, behind or with the page's printed rules, in Canvas and SVG alike. They are read as section properties and written back with their source spelling; documents saved with the earlier preserved envelope still export it. Paragraph and page borders share one stroke geometry. A paragraph's empty section properties now count as a section break when comparing round trips.

  支持显示 Word 页面边框：节的边框绘制在其页面四周，可从纸张边缘或正文起算，可显示于所有页、仅首页或首页以外的页，位于正文之下或与页面分隔线同层，Canvas 与 SVG 一致。页面边框作为节属性读取并按源写法写回；以旧的原文记录保存的文档仍可导出。段落边框与页面边框共用同一套线条几何。比较往返结果时，段落中的空节属性视为分节符。

- Display saved SmartArt diagrams and their labels in Classic and retain their native data and drawing parts in exported DOCX files. Bind the DrawingML namespace on picture hyperlinks so Word can open documents containing them.

  Classic 显示 SmartArt 的已保存绘图和可读标签，导出 DOCX 时保留原生数据与绘图部件。图片点击链接写入有效的 DrawingML 命名空间，供 Word 打开和导航。

## 0.0.3

## 0.0.2

### Patch Changes

- Convert validated same-paragraph legacy textbox chains into independently anchored OOXML frames with one author story. Add JSON-safe LitAST links and native regeneration that preserves chain order through text and geometry edits; Classic retains those links with an explicit warning that cross-frame text layout is unavailable.

  将验证完整的同段落旧版文本框链转换为各自独立锚定、共用一份作者正文的 OOXML 框。补齐 JSON 安全的 LitAST 链接和原生新包生成，使正文及几何编辑后仍保留框顺序；Classic 保全关系，并明确提示尚无跨框文字排版。

- Convert ordinary legacy DOC page borders with generation-aware color precedence, original spacing and section positioning. Preserve self-contained page-border XML through JSON, Classic editing and fresh DOCX export, with explicit limits for native rendering and resource-bound borders.

  转换旧版 DOC 普通页面边框，按新旧记录优先级保留颜色、原始间距与分节定位。自包含页面边框 XML 可经 JSON、Classic 编辑和新 DOCX 导出继续保全，并明确原生绘制及资源关联边框的支持边界。

- Preserve legacy DOC note numbering and placement in document settings and section overrides, keeping explicit zero and source restart semantics. Retain section-end endnote suppression through LitAST and regenerated DOCX, including explicit false. Report native editor limitations and keep settings connected to the actual note parts.

  将旧版 DOC 脚注尾注编号与位置保留到文档设置和分节覆盖，保留显式零与源重启语义。LitAST 和重新生成的 DOCX 保留节末尾注抑制及显式 false。明确报告编辑器原生消费边界，并使设置始终关联实际 note 部件。

- Preserve independent empty section-boundary paragraphs through DOCX and LitAST round trips. Classic keeps their source data outside editable body content and restores endpoint ownership through section splits, merges, undo and revision decisions.

  保全 DOCX 与 LitAST 往返中的独立分节空段。Classic 将源承载数据保存在可编辑正文之外，并在拆节、合节、撤销及修订决策中保留或恢复终点所有权。

- Preserve zero numbering starts through LitAST, DOCX parsing and regeneration, Classic commands, previews and AI format values. Keep instance and replacement-level starts distinct, restore pending main-body sequence identities through validated revision preservation, and keep accepted range-format no-ops from being retried per paragraph. Pending style-bound or auxiliary-story numbering remains outside this preservation path.

  打通 LitAST、DOCX 解析与再生成、Classic 命令、预览及 AI 格式值的零起点，分别保留实例和完整层级的起点；通过校验后的修订保留数据恢复待审正文序列身份，并防止成功无变化的范围格式被拆成逐段重试。该保留路径尚不支持编号样式消费者或辅助 Story 的待审编号。

# @quirekit/classic-table-model

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Content pasted from another Word document brings the paragraph, character and table styles it uses, with the styles they are based on and their numbering. Where the document already has a style of the same name, the content takes that style's look. DOCX export now also writes the numbering that belongs to a new style.

  从另一篇 Word 文档粘贴内容时，会一并带来所用的段落、字符和表格样式，以及它们基于的样式和自带的编号；文档已有同名样式时，内容采用文档自己的样式。导出 DOCX 时，新样式自带的编号也会写入文件。

## 0.5.0

### Patch Changes

- The AI reading of a table now names the rows and columns with tracked insertions or deletions, and marks the cells in them, so it no longer repeats a pending change or edits a row waiting to be removed.

  AI 读取表格时，会说明待审阅的新增和删除在第几行、第几列，并在对应单元格上标出，避免重复修改或去改等待删除的行。

- An AI edit no longer deletes rows or columns that are already pending deletion for good, and says so; an operation on a row an earlier one of the same edit deleted fails with that reason. Deleting rows and columns takes an optional `count`. Every write of one AI request, over several edit calls, is one undo.

  AI 编辑不再把已经待删的行、列真的删掉，并说明原因；同一次编辑里，前面已删掉的那一行再被指到，这一项报失败并写明原因。删行、删列可以带 `count` 一次删几行、几列。一次 AI 请求里的所有写入，即使分了几次编辑，按一次撤销就回到请求之前。

- Rows and columns that several operations of one AI edit name are the ones the model read, so "delete row 2, then row 3" deletes those two rows; an operation whose row an earlier one deleted fails. In tracked mode operations on one table are written one after another, as two requests would, and one undo still takes the whole edit back.

  AI 一次编辑里几项操作说的行号、列号都按读出时的表算，"删第 2 行、再删第 3 行"删的就是这两行；前面已删掉目标行的那一项报失败。修订模式下同一张表的几项操作依次分开写，结果和分两次请求相同，按一次撤销仍回到编辑之前。

- Adding, deleting or moving rows in a table with cells merged horizontally in an earlier Word version no longer marks those cells as merged vertically, which made the table refuse every later structural edit.

  表格里有旧版 Word 横向合并的单元格时，增、删、移动行不再把它们标成纵向合并；过去这会让表格此后的结构编辑全部失败。

- Merge Cells and Split Cells are now disabled in a single ordinary cell. The commands return false there instead of reporting success without changing anything.

  光标在单个普通单元格里时，“合并单元格”“拆分单元格”显示为不可用；命令在这种情况下返回 false，不再什么也没改却报告成功。

- Undoing the first paragraph or table style added in a shared Classic document now preserves styles added concurrently by other authors. New documents start with the built-in paragraph styles and an empty table styles registry. Upgrade clients and the room server together after pending edits have synced.

  在 Classic 协作文档中撤销首次新增的段落或表格样式时，会保留其他作者同时新增的样式。新文档使用内置段落样式和空的表格样式表。待编辑操作全部同步后，请同时升级客户端和协作服务端。

- Selecting a column by clicking or tapping its handle now skips headings shared with other columns. Copying, clearing or formatting the selected cells leaves neighboring columns and shared headings intact.

  点击或轻触列选择条时，会跳过与其他列共用的合并标题。复制、清空和设置单元格格式都只作用于选中格，保留相邻列和共享标题。

- Tables in documents of Word 2010 and earlier reach past the text by the outer cell margins, as in Word, so the text in their cells lines up with the text around them.

  Word 2010 及更早版本的文档里，表格与 Word 一样左右各伸出一个单元格边距，单元格里的文字与正文对齐。

- Cells merged down a column while tracking changes now show in the review list as one merge with the text it moved in, and the AI assistant sees which merges of a table are pending review.

  开着修订纵向合并的单元格，审阅列表现在显示成一条“合并单元格”，并写出并入的内容；AI 助手也能看到表格里哪些合并还待审阅。

- Text after a floating table in a footnote or endnote no longer covers the table.

  脚注和尾注里浮动表格后面的文字不再压在表格上。

- Resizing a table column is kept when the file is opened in Word, leaves the other columns as wide as they are shown, and ends at the dragged width in tables shrunk to fit a column.

  拖动或设置表格列宽后，用 Word 打开也是新的宽度；其他列保持当前显示的宽度；表格被缩小显示时，松手后的列宽与拖到的位置一致。

- Tables whose columns fit their content now have the same column widths as in Word: the widths of the cells decide instead of the recorded grid, and a word that does not fit widens the table. A column inserted into a table with set widths takes the width of the column beside it instead of almost none.

  由内容决定列宽的表格，列宽与 Word 一致：以单元格的宽度为准，不看文件里记的网格，放不下的长词会撑宽表格。在有列宽的表格里插入列时，新列与旁边的列同宽，不再窄得看不见。

- With changes tracked, formatting a table is now recorded and can be rejected: cell shading, borders, widths, margins and alignment, row heights, column widths, and the table's own style, alignment and width. The review card names what changed. Rows moved by dragging are recorded as inserted at their new place and deleted where they were; moved columns still take effect at once, with a notice.

  开着修订时，改表格格式会留下修订，可以接受或拒绝：单元格的底纹、边框、宽度、边距和对齐，行高，列宽，以及表格的样式、对齐和宽度。审阅卡片会写明改了哪几项。拖动移动行记为在新位置插入、在原处删除；移动列仍直接生效并提示。

- Read and save the former properties of tables, their grids, rows and cells through the records the revision extension decides. A file's `w:tblPrChange`, `w:tblGridChange`, `w:trPrChange` and `w:tcPrChange` are now listed with their author and time, can be accepted and rejected, and are written back as they were read; changes whose former value equals the current one and cells whose former value spans columns are kept instead of dropped. Cells of an inserted or deleted column keep their own marks, and a cell's own insertion is no longer lost when its former properties hold another one. The old `wordTablePropertyRevisions` attribute is removed.

  表格、网格、行和单元格的属性旧值改由修订扩展判定的记录读写：文件里的 `w:tblPrChange`、`w:tblGridChange`、`w:trPrChange`、`w:tcPrChange` 现在按作者和时间列出，可以接受和拒绝，存回时原样写出；旧值与现值相同的修订、旧值跨列的单元格不再被丢掉。插入或删除列的每个单元格各留自己的标记；单元格旧属性里另带插入标记时，它自己的插入标记不再丢失。旧的 `wordTablePropertyRevisions` 属性删除。

- Tables no longer carry the `legacyColumns` attribute. Column widths live in `grid`, and a tracked column-width change records `grid` on both sides.

  表格不再带 `legacyColumns` 属性。列宽只记在 `grid`，列宽修订的修改前后也都只记 `grid`。

- Rejecting a tracked split of a vertical merge merges the cells again, even when the lower cell holds text, as Word does.

  拒绝纵向合并的拆分时，即使下面的格里有字，也会重新合并，与 Word 一致。

- The borders a table row sets apart from its table now keep their former value in a tracked change of their own, so rejecting a change of the row's height no longer clears them.

  表格行单独设置的边框，现在用自己的一条修订记住原来的值；拒绝行高的修订，不再把这一行的边框一起清掉。

- Tables keep the record of a tracked row or cell insertion or deletion in their own schema, so a tracked row insertion is recorded without content controls installed.

  表格自己的结构里就有行、格增删的修订记录，不装内容控件时插入行也会记成修订。

- Remove the old structural revision attribute of table cells: inserted and deleted rows and cells are recorded on the node's own revision.

  去掉表格单元格旧的结构修订属性：行和格的插入、删除都记在节点自己的修订上。

- Put in and take out single table cells as Word does, with or without tracked changes: deleting a cell moves the cells after it left and leaves the empty grid at the row's end, and inserting one moves the cells from it right into that empty grid. The `route` option is gone. With changes tracked, the cell is marked inserted or deleted, and accepting gives the same table as the untracked command.

  单独插入、删除一格按 Word 的做法，开不开修订都一样：删除一格时后面的格左移，空位留在行尾；插入一格时从它起的格右移，占用行尾的空位。`route` 选项已去掉。开着修订时格标成插入或删除，接受后的结果与不开修订相同。

- Mark the sorted rows a tracked table sort puts in as inserted, beside the original rows marked deleted, as Word records a sort.

  开着修订排序表格时，排好的行记成插入，原来的行记成删除，和 Word 一样。

- With track changes on, a deletion that runs across a table now records the rows it covers as deleted rows instead of removing them without a revision; a partly selected row keeps its structure and only the selected text is marked deleted.

  开启修订时，跨过表格的删除会把整段覆盖的行记成整行删除，不再不留修订直接删掉；只选中一部分的行保留结构，只把选中的文字记成删除。

## 0.4.0

### Patch Changes

- Left and right border commands on a right-to-left table now change the side you see, as Word does. Files still store the borders the way Word writes them.

  在从右到左的表格上设置或清除左、右框线时，改的是看到的那一侧，与 Word 一致；文件里仍按 Word 的写法保存。

- Switching a document between Word 2010 and later compatibility modes lays out its tables again, also when it has no table styles.

  文档在 Word 2010 及更早的兼容模式与新版模式之间切换时，没有表格样式的文档也会重新排版表格。

- Table borders written as `start` and `end`, as Strict documents and some other editors do, are now shown and survive border edits. Right-to-left tables draw the left border on the first column at the right edge, as Word does.

  写成 `start`、`end` 的表格左右边框（Strict 格式和部分编辑器的写法）现在能显示，改过边框再导出也不会丢失。从右到左的表格按 Word 的规则，把左边框画在右侧第一列的外缘。

- Tables in vertical sections stay horizontal as in Word: the table keeps its orientation at the start of the column where it stands, and the following columns start below it. Clicks, arrow keys and table handles work inside it, and clicks reach the full length of every vertical column.

  竖排节里的表格与 Word 一样保持横排：表格按原方向放在所在列的起点，后续各列从表格下方开始排。表格内可以点击、用方向键移动并显示表格操作手柄；竖排列的整列长度都能点中。

- Word documents now collapse paragraph spacing across content controls and section breaks as Word does: the space between a paragraph and the first or last paragraph inside a content control is the larger of the two, a new section's first paragraph keeps only the space before that exceeds the previous section's space after, and a continuous section starts that space below the previous content. Tables in documents without a default table style use Word's built-in Normal Table, so their cells have no top or bottom padding.

  Word 文档的段距跨内容控件和分节符时按 Word 规则折叠：段落与内容控件内首段或末段之间取两者较大的间距；新节首段只保留超出上一节段后距的段前距，连续节从上一节内容下方相应位置开始。没有默认表格样式的文档使用 Word 内置的普通表格，单元格上下不再留空。

## 0.3.3

### Patch Changes

- Right-to-left paragraphs order mixed Arabic, English and numbers as Word does, with the closing period at the left end, in both Canvas and SVG. Right-to-left tables (w:bidiVisual) put the first column on the right, and Table settings › Layout gains a Table direction option.

  从右到左段落中阿拉伯文、英文与数字的混排顺序与 Word 一致，句末标点落在行的左端，Canvas 与 SVG 相同。从右到左表格（w:bidiVisual）的第一列排在最右侧，“表格设置 › 布局”新增“表格方向”。

- Aligning a whole table left, center or right now clears row-level alignment overrides, so Word places every row where the table alignment says instead of keeping the old row alignment.

  设置表格整体左对齐、居中或右对齐时，同时清除各行自带的对齐覆盖，Word 中每一行都按新的表格对齐摆放，不再保留旧的行级对齐。

- Table cells with Word stripe or cross shading patterns now show the pattern in both Canvas and SVG rendering instead of a flat color, and the table settings cell tab lets you pick a shading pattern and its color.

  表格单元格的 Word 横线、竖线、斜线与网格底纹图案现在在 Canvas 与 SVG 渲染下都按图案显示，不再平涂成单色；表格设置的单元格页可以选择底纹图案及其颜色。

## 0.3.2

### Patch Changes

- Tables can now be autofit to their contents or to the window, or have their column widths fixed, from More table actions › AutoFit, as in Word. Each preset writes Word's table width, layout, indent, grid and cell widths together in one undoable step; the new `autoFitWordTable()` command applies them.

  表格现在可以像 Word 一样从“更多表格操作 › 自动调整”根据内容调整、根据窗口调整或固定列宽。每个预设一次写入 Word 的表格宽度、布局方式、缩进、网格与单元格宽度，可一次撤销；新命令 `autoFitWordTable()` 完成这些设置。

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Typing in long tables stays responsive as rows are added. The Word table map is built once per table version instead of once per consumer, and row geometry, row heights, page projection, border merging and cell actions find cells by row or id instead of rescanning the table.

  长表格增加行数后，输入依然跟手。Word 表格映射每个表格版本只构建一次，不再由每个使用方各建一遍；行几何、行高、分页投影、边框合并与单元格操作改为按行号或 id 查找单元格，不再反复遍历整张表。

- Move the Word sort key parsing and ordering to `@quirekit/extension-authoring` (`readTextSortValue`, `orderTextSortItems`, re-exported under the Word names by `@quirekit/classic-table-model`), and add paragraph sorting to OFD (`sortOFDFlowParagraphs`, `textFlow.sortParagraphs`).

  将 Word 排序关键字的解析与排序移到 `@quirekit/extension-authoring`（`readTextSortValue`、`orderTextSortItems`，`@quirekit/classic-table-model` 以原 Word 名称再导出），并为 OFD 新增段落排序（`sortOFDFlowParagraphs`、`textFlow.sortParagraphs`）。

- Opening documents with large style sheets uses less memory. Layout caches identify paragraph and table style sheets by a short content digest instead of their full JSON, which reached millions of characters and was copied into every table cache key. `@quirekit/classic-styles-model` exports `digestWordStyleRegistry`.

  打开样式表很大的文档时占用的内存更少。排版缓存改用段落与表格样式表的短内容摘要识别样式表，不再使用完整 JSON；后者可达数百万字符，并被复制进每个表格缓存键。`@quirekit/classic-styles-model` 新增导出 `digestWordStyleRegistry`。

- Table cells now lay out and paint vertical text from Word's text direction: `tbRlV` keeps Chinese characters upright in right-to-left columns, `tbRl` and `btLr` turn the whole text. Vertical text does not make its row taller, matching Word, and PDF export follows the screen. The table toolbar and Table settings offer a Text direction choice. Clicking, the caret and selection inside vertical cells are not finished yet.

  表格单元格按 Word 的文字方向排版和绘制竖排文字：`tbRlV` 让汉字直立、从右向左分列，`tbRl` 与 `btLr` 整段转向。与 Word 一致，竖排文字不撑高行；PDF 导出与屏幕一致。表格工具条和“表格设置”可选择文字方向。竖排单元格内的点击定位、光标和选区尚未完成。

- Word table rows with an explicit height now add the declared top and bottom cell margins, as Word does: a minimum height adds the largest of both, an exact height adds the largest bottom margin. Rows of tables that declare no vertical margins keep their height, and OFD tables are unaffected.

  Word 表格中设了行高的行与 Word 一致地另加声明的单元格上下边距：最小行高加最大的上、下边距，固定行高加最大的下边距。未声明上下边距的表格行高不变，OFD 表格不受影响。

- Keep tables, pictures and text formatting when a legacy Word file repeats the empty default character style or contains a bounded zero-valued paragraph property. Import direct cell borders, border colors and shading. Classic paints solid and percentage cell fills with explicit colors and retains the original pattern on export. Word files with a mismatched DOC or DOCX suffix open through the appropriate enabled reader.

  旧版 Word 文档重复引用默认字符样式或包含已知长度的零值段落属性时，尽力导入保留表格、图片和文字格式。支持导入单元格直接设置的边框、边线颜色及底纹。Classic 可显示显式颜色的实心和百分比底纹，导出保留原始图案。扩展名误标为 DOC 或 DOCX 的 Word 文档根据内容交给宿主已启用的读取器。

## 0.0.3

### Patch Changes

- Rows of a newly inserted table without a set height now take their content height, as in Word and WPS, instead of rising to 28px. Text no longer leaves a gap below it in each row, and a table keeps the same row heights after a round trip through DOCX.

  新插入表格中未设行高的行现在按内容定高，与 Word、WPS 一致，不再抬到 28px。每行文字下方不再留出空白，表格经 DOCX 往返后行高保持不变。

## 0.0.2

### Patch Changes

- The Block editor now declares how its content merges in collaboration, and block identities are no longer rewritten when a peer receives a collaborative change. Numbering and table merge rules live in the shared models, so Classic and Block use the same ones.

  Block 编辑器现在声明了协同时内容如何合并，成员收到协同改动时不再改写块身份。编号与表格的合并规则放在共享模型包中，Classic 与 Block 共用。

- Project legacy DOC table grids, preferred dimensions, row settings and horizontal/vertical merges while retaining physical continuation cells and explicit loss boundaries. Preserve false table-header values in LitAST. Derive Classic horizontal merge rectangles for selection, splitting, history and clipboard output without rewriting source cells.

  旧版 DOC 转换保留表格网格、首选尺寸、行属性及横纵合并，保全物理续格并明确未支持边界；LitAST 保留显式 false 标题行。Classic 派生横向合并矩形，贯通选择、拆分、历史和剪贴板，不改写原始源格。

- Convert legacy DOC floating-table positions, text clearances and overlap rules, including tables in headers and footers. Accept stale header directories when the header story is empty. Honor explicit clearing of imported table-position aliases across Classic layout and DOCX export.

  转换旧版 DOC 浮动表格的位置、文字距离与重叠规则，覆盖页眉页脚中的表格。兼容空页眉故事的残留目录。Classic 布局与 DOCX 导出统一遵循表格定位属性的显式清除，避免导入别名重新生效。

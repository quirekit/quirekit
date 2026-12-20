# @quirekit/classic-table-model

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

# @quirekit/layout

## 0.3.3

### Patch Changes

- In balanced columns, a paragraph whose wrapping object is offset from it now starts in the next column when the object would reach past the column bottom, so the paragraph and its object stay together as in Word.

  在平衡分栏中，段落带着相对它偏移、让文字绕排的对象时，如果对象会超出栏底，段落改从下一栏开始，段落与对象保持在一起，与 Word 一致。

- A drop cap now also indents the body line that starts exactly at its bottom, as Word does, so a three-line drop cap on a document grid indents four lines.

  首字下沉现在与 Word 一样，也让起点恰好在框底的正文行缩进，因此行网格文档中下沉 3 行会缩进 4 行正文。

- Narrow floating tables now wrap body text around both sides as Word does, keeping their distance from text, and auto-width floating tables shrink to their column widths before alignment. Table settings › Layout edits the distance from text on each side, and a newly floated table keeps Word's 0.32 cm on its left and right.

  不占满版心的浮动表格按 Word 的方式让正文在两侧绕排，并保留距正文的间隔；自动宽度的浮动表格先按列宽收窄再对齐。“表格设置 → 布局”可以修改距正文上下左右的距离，新设为浮动的表格左右各留 Word 默认的 0.32 cm。

- Right-to-left paragraphs order mixed Arabic, English and numbers as Word does, with the closing period at the left end, in both Canvas and SVG. Right-to-left tables (w:bidiVisual) put the first column on the right, and Table settings › Layout gains a Table direction option.

  从右到左段落中阿拉伯文、英文与数字的混排顺序与 Word 一致，句末标点落在行的左端，Canvas 与 SVG 相同。从右到左表格（w:bidiVisual）的第一列排在最右侧，“表格设置 › 布局”新增“表格方向”。

- Where two adjacent table cells set different borders on the edge they share, the winner is now chosen by width times line style as in Word, so a thin double border can win over a wider single line.

  相邻单元格在共用边上设置了不同边框时，按 Word 的规则以“线宽 × 线型”决定显示哪一条，细双线可以胜过更宽的单线。

- Table cells with Word stripe or cross shading patterns now show the pattern in both Canvas and SVG rendering instead of a flat color, and the table settings cell tab lets you pick a shading pattern and its color.

  表格单元格的 Word 横线、竖线、斜线与网格底纹图案现在在 Canvas 与 SVG 渲染下都按图案显示，不再平涂成单色；表格设置的单元格页可以选择底纹图案及其颜色。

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

- A paragraph set to start on a new page now starts one when it opens a section that continues on the same page as the previous section, as in Word; a section that already starts on a new page still adds no blank page.

  设置了“段前分页”的段落作为连续分节符后新节的第一段时，会像 Word 一样另起一页；本身已从新页开始的分节不会多出空白页。

- Lines holding a footnote or endnote reference keep their normal height on a line grid instead of taking two grid lines. A footnote that continues on the next page now shows the document's continuation notice, such as "(continued)", below its last line on the page, and the continuation separator on the next page is as short as the normal separator, as in Word.

  含脚注或尾注引用的行在行网格中保持正常行高，不再占两格。跨页续排的脚注会在本页末行下方显示文档定义的续接通知（如“（转下页）”），下一页的续接分隔线与普通分隔线等长，与 Word 一致。

- Multiple and at-least line spacing now take effect in documents with a line grid, including spacing inherited from styles: 1.5 or 2.5 lines scale the grid pitch and an at-least height raises the line with the extra space above the text, as in Word.

  设置了文档网格的文档中，倍数行距与最小值行距（含样式继承的行距）现在生效：1.5 倍、2.5 倍按网格行距的倍数排版，最小值行距把行抬高并把多出的空间放在文字上方，与 Word 一致。

- Text keeps wrapping around floating objects on a page when one object positioned relative to a character or a column moves with its own wrap; that object is held at a settled position instead of turning off wrapping for every object in the section.

  当某个相对字符或相对栏定位的浮动对象随自身绕排来回移动时，页面上的文字仍会绕排所有浮动对象；该对象停在稳定的位置，不再让整节对象都取消绕排。

- Bullets written in the Symbol or Wingdings font and picture bullets now display as in Word instead of missing-glyph boxes. Symbol dots, Wingdings arrows, squares and check marks show as their Unicode equivalents, and picture bullets show their image scaled with the marker font size. The original font, character and picture are kept on export.

  用 Symbol 或 Wingdings 字体写的项目符号以及图片项目符号现在与 Word 显示一致，不再是缺字方框：Symbol 圆点、Wingdings 箭头、方块和对勾显示为对应的 Unicode 字符，图片项目符号按编号字号缩放显示图片。导出时保留原字体、原字符和图片。

- Bold text in a font without a bold face, such as SimSun, now takes the extra width Word gives synthesized bold: each character advances 1/51 of the font size further, so bold runs wrap where they do in Word. Fonts with a real bold face are unchanged.

  宋体等没有粗体字形的字体加粗时，按 Word 合成粗体的方式略微加宽：每个字多前进字号的 1/51，加粗文字的换行位置与 Word 一致；有粗体字形的字体不变。

- A left-aligned table with a negative indent now extends into the left page margin by that amount, as in Word, instead of stopping at the body edge.

  左对齐且缩进为负的表格会像 Word 一样按缩进量伸入左页边距，不再停在正文左边界。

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

- The text caret is now sized from the font size alone, 15/16 em above the baseline and 1/4 em below, instead of filling the whole line. East Asian and Latin text, collapsed hidden text, paragraph ends and empty lines of one size share one caret height. Line height, pagination and selection highlights are unchanged. `resolveQuireTextFragmentCaretRect` returns this box.

  文字光标改为只按字号取高（基线以上 15/16 em、以下 1/4 em），不再撑满整行。同一字号下，中文、西文、折叠的隐藏文字、段尾与空段落的光标高度一致。行高、分页和选区高亮不变。`resolveQuireTextFragmentCaretRect` 返回这一光标框。

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- Honor Word's trailing-space wrapping setting and fit Chinese punctuation on tight lines in Classic and its fixed-layout exports. Show the configured page margins when a header or footer occupies part of the text area.

  Classic 和固定版式导出遵循 Word 的行尾空格换行设置，在行宽不足时压缩中文标点空白。页眉或页脚占用正文空间时，编辑器角标显示文档设置的页边距。

- Measure eligible rectangular drawing text boxes before positioning them. Shape auto-fit grows the frame to keep text visible and respects explicit line breaks. DOCX round trips retain the authored dimensions and fitting settings.

  先测量支持自动贴合的矩形文本框，再确定其位置。框可随文字增长并保留显式换行，DOCX 往返保留源尺寸和贴合设置。

- Render weights beyond regular and bold from font names. A weight face name such as `Noto Sans SC Light`, `Calibri Light` or `Noto Serif SC Black` falls back to its typographic family at that weight, so canvas measurement, painting and export use the light, medium, semibold or black face; bold on such a font goes one weight heavier. The document keeps the font name unchanged, and the Classic font list offers these weights for application-mounted families that declare them.

  文字可以按字体名呈现常规和加粗以外的字重。`Noto Sans SC Light`、`Calibri Light`、`Noto Serif SC Black` 这类字重字体名缺失时，按同一字族的对应字重绘制，画布量宽、绘制与导出都使用细体、中粗、半粗或特粗字面；这类字体再加粗时加重一档。文档中的字体名保持不变，Classic 字体下拉为声明了多字重的挂载字族列出这些字重。

- Drop caps, text frames and page borders can now be set in the editor. Insert > Drop cap drops or hangs the first letter of a paragraph with a chosen font, number of lines and distance, as Word and WPS do, and a hung letter now sits in the margin. The paragraph settings put paragraphs in a text frame and set its width, position, distance and wrapping. Page > Page borders draws a border around a section's pages with a chosen line, width, color, distance and pages.

  首字下沉、文本框架与页面边框现在可以在编辑器中设置。“插入 → 首字下沉”可像 Word 和 WPS 一样让段落首字下沉或悬挂，并选择字体、下沉行数和距正文，悬挂的首字现在位于页边距中。段落设置可将段落放入文本框架，并设置宽度、位置、距正文和环绕方式。“页面 → 页面边框”可为节的页面添加边框，并选择线型、宽度、颜色、距离和应用的页面。

- A drop cap or other frame sized to its content now starts at its anchored edge with the paragraph's indentation inside it, so no text slips into the gap beside an indented drop cap; text beside it breaks where WPS breaks it.

  按内容定宽的首字下沉等框架从锚定边缘起算，段落缩进留在框架内，带缩进的首字左侧不再漏排正文；旁边正文的换行与 WPS 一致。

- Large tables respond faster to clicks and typing. Border classification, layout result validation, row text slicing and gridline guides now look cells up by row and id instead of rescanning the whole table, so their cost grows with the number of cells rather than its square.

  大表格的点击与输入更快响应。边框外圈判断、排版结果校验、行文字切分和表格虚框改为按行号与 id 查找单元格，不再反复遍历整张表，耗时随单元格数线性增长，而不是平方增长。

- Typing in long tables stays responsive as rows are added. The Word table map is built once per table version instead of once per consumer, and row geometry, row heights, page projection, border merging and cell actions find cells by row or id instead of rescanning the table.

  长表格增加行数后，输入依然跟手。Word 表格映射每个表格版本只构建一次，不再由每个使用方各建一遍；行几何、行高、分页投影、边框合并与单元格操作改为按行号或 id 查找单元格，不再反复遍历整张表。

- Text without spaces no longer breaks at punctuation or non-ASCII letters. Strings such as "99.99%", "x@y.com", "e.g." and "résumé" now move to the next line whole, as in Word; East Asian text still breaks between characters, and a hyphen still allows a break after it. Table auto-fit widths use the same rule.

  不含空格的西文串不再在标点或非 ASCII 字母处断开。“99.99%”“x@y.com”“e.g.”“résumé”这类串会整体移到下一行，与 Word 一致；中日韩文字仍可在字间断行，连字符后仍可断。表格自动列宽也按同一规则计算。

- Large documents take less memory: table cells build their caret positions only when an interaction queries them, and paragraph, style-text and table-row layout signatures are kept as short digests. On a 177-page document the resident heap drops from 648 to 583 MiB and the peak from 1,373 to 1,265 MiB, with the same layout. `@quirekit/layout` exports `digestQuireLayoutSignature`.

  大文档占用的内存更少：表格单元格的光标位置在交互查询时才生成，段落、样式文字与表格行的排版签名改为保存短摘要。177 页文档的常驻堆从 648 MiB 降到 583 MiB，峰值从 1,373 MiB 降到 1,265 MiB，排版结果不变。`@quirekit/layout` 导出 `digestQuireLayoutSignature`。

- Large documents open with less memory: text fragments, layout inputs and table-cell query products that compute caret positions or layout signatures on first read now share one getter, so the browser keeps them as compact objects instead of per-object dictionaries. On a 177-page document the production build's resident heap drops from 466 to 416 MiB and the smallest JS heap that can open it from about 940 to 820 MiB, with the same layout and caret geometry.

  大文档打开时占用的内存更少：按需计算光标位置或排版签名的文字片段、排版输入与表格单元格查询产品改为共用一个读取函数，浏览器得以把它们保存为紧凑对象，而不是每个对象一份属性字典。177 页文档在生产构建下常驻堆从 466 MiB 降到 416 MiB，能打开它的最小 JS 堆从约 940 MiB 降到 820 MiB，排版与光标几何不变。

- A paragraph at the top of a page that becomes shorter now moves back to the previous page as soon as it fits, instead of staying behind until another edit repaginates the document; a page-break rule such as keep with next that changes without moving any text is applied at once. Pagination after Enter is also several times faster in documents whose paragraphs repeat the same shape.

  页首的段落变短到能放进上一页时，现在会立即回到上一页，不再等其他编辑触发重新分页才纠正；只改了分页规则（例如与下段同页）而文字位置不变时，也会立即生效。段落形状重复的文档里，回车后的分页快了数倍。

- Typing in a long single-section document no longer rebuilds the pagination input of every line on each keystroke: lines are generated only for the page being repaginated and at the edges of the other pages. In a 12000-paragraph document a keystroke frame takes about 13 ms instead of 24 ms and allocates about a third of the memory; pressing Enter is faster as well.

  在很长的单分节文档里打字，不再每次按键为每一行重建分页输入：只生成被重排那一页的行，以及其余各页边缘的行。12000 段的文档里一次按键的排版帧从约 24 ms 降到约 13 ms，分配的内存约为原来的三分之一；回车也更快。

- Project nested table rows, cells, and content together when a parent cell spans pages. Classic displays previously hidden nested content and resolves its caret and hit positions on the correct page.

  父单元格跨页时一并投影嵌套表格的行、单元格和内容。Classic 恢复此前漏画的嵌套正文，并在对应页面定位光标和点击位置。

- Add rectangular OFD table-cell merging and restoration to existing grid tracks, preserving rich paragraphs, stable identities and atomic undo. Share native grid path generation and spanning-row height calculation, and make hit testing, selection, Tab navigation, row/column edits and draft chrome follow logical cell spans. Persist validated span geometry while retaining older table metadata support.

  增加 OFD 表格矩形合并与取消合并，恢复已有网格轨道并保留富文本段落、稳定身份和原子撤销。共用原生网格路径和跨行高度运算，使命中、选区、Tab 导航、行列操作与草稿操作条遵循逻辑单元格跨度。保存并校验跨度几何，继续兼容旧表格元数据。

- Add native OFD table borders with exact shared-edge ownership, eight range actions, four line styles, point widths and opaque RGB colors. Preserve borders through text growth, row and column edits, merging, undo and save/reopen, with safe text insets and reversible previews even when the structural grid is invisible. Share Classic's border panel and width input batching through editor-ui, and reuse layout stroke and dash helpers without introducing a second rendering model.

  新增原生 OFD 表格边框，提供精确共边、八种范围操作、四种线型、磅值线宽与不透明 RGB 颜色。文字撑高、行列操作、合并、撤销和保存重开均保留边框，内容内缩容纳粗线，网格不可见时仍支持可取消的输入预览。通过 editor-ui 共用 Classic 边框面板与线宽输入合并，并复用 layout 的笔画和虚线规则，不引入第二套绘制模型。

- Share Classic click tracking through a document-independent pointer package and expose lightweight word segmentation. Align OFD word, paragraph and table-cell multi-click selection, preserving ranges on pointer release. Keep glyph-path rendering while correcting physical page scaling and projecting crisp carets across zoom and device pixel ratios without opacity-animation resampling.

  将 Classic 连续点击计数抽为独立指针包，并提供轻量分词入口。OFD 复用词、段落及单元格的多击选择规则，松开鼠标后保留扩展选区。继续使用字形路径绘制，修正页面物理比例，并在缩放和不同设备像素密度下绘制清晰光标，避免透明度动画造成二次采样。

- Reuse the shared SVG surface and bounded font outlines for OFD text, paths, decorations, and selection while preserving native transforms and clipping. Expose isolated outline and formatting entry points, and share searchable document-font fields with Classic. Retain control focus during font updates and restore the text selection when returning from settings after undo/redo. Keep controlled Combobox labels in sync when asynchronous selections update their values and options together.

  OFD 文字、路径、装饰与选区复用公共 SVG 绘制和有界字形轮廓缓存，保留原生变换及裁剪。提供独立的轮廓与格式控件入口，与 Classic 共用可搜索的文档字体字段；字体更新时保留设置控件焦点，撤销重做后关闭设置恢复原文字选区。受控 Combobox 在异步选择同时更新值和选项后保持正确标签。

- Expose physical sheet and document page totals together to page-model formatters.

  向页面模型的格式化函数提供同一分页结果中的物理页序号和全文页数。

- Consecutive paragraphs with the same borders and side indents now form one bordered box, as in Word: the top border closes only the first paragraph, the bottom border only the last, the sides and shading run through the spacing between them, and a between border is drawn between paragraphs. Consecutive shaded paragraphs with the same indents also fill the spacing between them.

  边框与左右缩进相同的相邻段落与 Word 一样合成一个框：上边框只在首段、下边框只在末段，左右边框与底纹连续穿过段间距，设置了段间框线时画在段与段之间。缩进相同、只有底纹的相邻段落，底纹同样填满段间距。

- Wrap overwide auto-fitting text boxes at the containing flow width and position their contextual toolbar using the visible page bounds. Preserve editable lines and physical page sizes when exporting positioned OFD text to DOCX.

  超宽自动贴合文本框按所属正文宽度换行，工具条根据页内可见范围定位。OFD 定位文字导出 DOCX 时保留可编辑的源换行和物理纸张尺寸。

- Draw one winning line on a table edge shared by two cells whose coordinates differ only by floating-point noise, instead of both cells' borders, as Word does. A page that only touches the top of the next row no longer gets an empty part of that row with a stray line at its bottom.

  相邻两个单元格共用的表格边，坐标只差浮点误差时也只画冲突胜出的那一条线，与 Word 一致，不再两条都画；页面只碰到下一行顶边时，不再在页底多出一段只带一条线的空行。

- Reserve the border a table draws where it breaks between pages, as Word does. The line below the last part on a page hangs below it and must fit in the page body, so a row moves to the next page when it would not; a page continuing the table opens with its top border above the first row's text. Pages break at the same rows as in Word, and the lines at a break no longer overlap the text. Measured containers accept `pageBreakTrailing` for the space an item needs below it when the page breaks after it.

  按 Word 的做法为表格跨页断开处的边框留出空间：页面最后一段下方的线画在其下并必须落在正文区内，放不下时这一行移到下一页；续页从表格上边框开始，首行文字在线下方。分页位置与 Word 相同，断开处的线不再压到文字。分页容器的条目新增 `pageBreakTrailing`，表示在其后断页时需要的下方空间。

- Table cell text is no longer clipped sideways at the cell border, as in Word: a marker hanging on the border between two columns is painted whole in the editor, PDF and OFD. Cells are still culled by their own bounds.

  与 Word 一致，单元格文字在水平方向不再被单元格边框裁掉：压在两列分界线上的记号在编辑器、PDF、OFD 中完整显示；视口剔除仍按单元格自身范围。

- Table cell content now clips to the cell's full width instead of its content box, so text hanging into the cell's side margins, such as a negative first-line indent, is painted as in Word. Vertical clipping is unchanged.

  单元格内容的裁剪范围在水平方向扩到整个单元格，伸入左右边距的文字（如首行负缩进）与 Word 一样画出来；垂直方向的裁剪不变。

- Wrap text around cell-anchored square pictures within the cell content area, include them in row height, and keep exact-fit pictures visible after pagination.

  单元格内的方形环绕图片按内容区排版，文字沿图侧换行，表格自动行高容纳完整图片，分页后贴合格高的图片也能正常显示。

- Clicking, the caret, selection and dragging now work inside vertical table cells: a click lands on the character boundary under it, the caret is a horizontal bar across the column, selections highlight along the column, and the up and down arrow keys step through the column one character at a time.

  竖排表格单元格内可以点击定位、显示光标、选择和拖选：点击落在指针所在的字间，光标是横跨该列的横条，选区沿列高亮，上下方向键在列内逐字移动。

- Table cells now lay out and paint vertical text from Word's text direction: `tbRlV` keeps Chinese characters upright in right-to-left columns, `tbRl` and `btLr` turn the whole text. Vertical text does not make its row taller, matching Word, and PDF export follows the screen. The table toolbar and Table settings offer a Text direction choice. Clicking, the caret and selection inside vertical cells are not finished yet.

  表格单元格按 Word 的文字方向排版和绘制竖排文字：`tbRlV` 让汉字直立、从右向左分列，`tbRl` 与 `btLr` 整段转向。与 Word 一致，竖排文字不撑高行；PDF 导出与屏幕一致。表格工具条和“表格设置”可选择文字方向。竖排单元格内的点击定位、光标和选区尚未完成。

- Align centred and bottom-aligned cells of a table row divided between pages as Word does: the cell aligns within the part of the row on the page where its content begins, and continues at the top on later pages. The row breaks where its lines sit before alignment, so a short centred cell stays on the first page instead of moving to the next. A bottom-aligned cell no longer loses its first-page part. Canvas, PDF and OFD export follow the same rule.

  表格中被拆到两页的行，居中、底端对齐的单元格改为与 Word 一致：在内容开始的那一页、按这一行在本页的那段对齐，之后各页靠顶。行按对齐前的位置断开，单行居中的内容留在第一页，不再跑到下一页；底端对齐的单元格在第一页不再缺失。Canvas 显示与 PDF、OFD 导出一致。

- Word table rows with an explicit height now add the declared top and bottom cell margins, as Word does: a minimum height adds the largest of both, an exact height adds the largest bottom margin. Rows of tables that declare no vertical margins keep their height, and OFD tables are unaffected.

  Word 表格中设了行高的行与 Word 一致地另加声明的单元格上下边距：最小行高加最大的上、下边距，固定行高加最大的下边距。未声明上下边距的表格行高不变，OFD 表格不受影响。

- Tables no longer grow taller in pagination when a line in a vertically merged cell, such as a picture spanning several rows, starts in an earlier row than the one holding its baseline. The part above that row was counted twice, so such tables could break onto a second page that Word does not need.

  纵向合并单元格中的一行（如跨多行的照片）起始于其基线所在行之前的行时，表格在分页中不再被额外撑高。此前该行在那一行之上的部分被重复计算，表格可能多出 Word 中不存在的第二页。

- Text inside shapes and text boxes now follows the text body's vertical anchor: a short story sits in the middle or at the bottom of its frame when the shape says so, as in Word, instead of always at the top.

  形状和文本框里的文字按文本主体的垂直锚定位置排布：文字较少时可以居中或靠下，与 Word 一致，不再总是靠上。

- Tables without their own color no longer paint a white background, so the page color and drawings placed behind the text show through, as they do in Word.

  没有设置底色的表格不再铺白底，页面颜色和衬于文字下方的图形会透出来，与 Word 一致。

- Building the document-level anchor, capability, flow-gap and table hit-target lists no longer walks every paragraph of a long section on each keystroke; only children that can contribute are visited, and the list of those children is carried over from the previous frame.

  每次按键生成文档级的锚点、源能力、排除缺口与表格命中目标清单时，不再遍历长分节的每个段落：只访问可能有贡献的子级，这份下标表从上一帧沿用。

- Paragraphs now honour Word's "Don't add space between paragraphs of the same style": the setting is read from direct formatting and from styles such as List Paragraph, a contextual paragraph drops its spacing toward a neighbour of the same style, and the Paragraph panel offers the checkbox. List items imported from Word no longer show the style's space between them.

  段落支持 Word 的“不在相同样式的段落间增加间距”：从直接格式和“列表段落”等样式读取该设置，开启后与相同样式的相邻段落之间不计本段朝向对方一侧的段距；段落面板提供对应复选框。从 Word 导入的列表项之间不再出现样式规定的段距。

- Word documents now lay out Chinese, Japanese and Korean fonts with Word's single-line height, 1.3 times the font's own height, so pages break where Word breaks them. A full-width closing mark such as "。" or "，" may also extend past the end of a line instead of pulling the previous character onto the next line, unless the paragraph turns `overflowPunct` off.

  Word 文档中的中日韩字体按 Word 的单倍行高排版，即字体自身高度的 1.3 倍，分页位置与 Word 一致。“。”“，”等全角收尾标点可以伸出行尾，不再把前一个字一起带到下一行；段落关闭 `overflowPunct` 时保持原来的换行方式。

- Keep tables, pictures and text formatting when a legacy Word file repeats the empty default character style or contains a bounded zero-valued paragraph property. Import direct cell borders, border colors and shading. Classic paints solid and percentage cell fills with explicit colors and retains the original pattern on export. Word files with a mismatched DOC or DOCX suffix open through the appropriate enabled reader.

  旧版 Word 文档重复引用默认字符样式或包含已知长度的零值段落属性时，尽力导入保留表格、图片和文字格式。支持导入单元格直接设置的边框、边线颜色及底纹。Classic 可显示显式颜色的实心和百分比底纹，导出保留原始图案。扩展名误标为 DOC 或 DOCX 的 Word 文档根据内容交给宿主已启用的读取器。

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

- Paragraphs now honour Word's text alignment for characters of different sizes on one line: top, centred and bottom alignment place each run within the line's text instead of on the shared baseline, the setting is read from direct formatting and styles and written back, and the Paragraph panel's Chinese typography group offers it.

  段落支持 Word 的“文本对齐方式”：同一行中大小不同的文字可按顶端、居中、底端对齐，不再一律对齐基线；该设置从直接格式与样式读取并写回，段落面板“中文排版”提供选择。

## 0.0.3

## 0.0.2

### Patch Changes

- An inline object whose source node spans several positions, such as a phonetic guide holding base text, now ends its fragment and caret stops after the whole node. Clicking after the guide places the caret beside it, so typed and IME text no longer enters the guide's base text.

  源节点占多个位置的内联对象（如带底字的拼音指南）现在把片段和光标停靠点的终点放在整个节点之后。点击拼音后方时光标落在它旁边，键入和输入法文字不再进入拼音的底字。

# @quirekit/classic-styles-model

## 0.4.0

### Patch Changes

- Paragraphs with automatic spacing before or after (`w:beforeAutospacing`/`w:afterAutospacing`, common in documents converted from HTML) now get Word's 14pt instead of the numeric value next to the switch, dropping to zero at the start of a container, at the end of a table cell and between items of the same list, so such documents paginate like Word.

  段前、段后设为“自动”的段落（`w:beforeAutospacing`/`w:afterAutospacing`，HTML 转换的文档里很常见）改按 Word 的 14pt 排版，不再使用开关旁边的数值；在容器开头、表格单元格末尾以及同一列表的相邻项之间取 0，这类文档的分页与 Word 一致。

## 0.3.3

## 0.3.2

### Patch Changes

- Bold, italic and the other on/off text properties now follow Word along a style's "based on" chain: the nearest style that sets the property decides it, so a derived style can turn off its parent's bold, and setting bold again on a child keeps it bold. The property still flips when a character style and a paragraph style both set it. Styles edited in the editor are written to DOCX with the same meaning.

  加粗、倾斜等开关型文字属性在样式“基于”链上的取值现在与 Word 一致：离段落最近、设置了该属性的样式说了算，派生样式可以取消父样式的加粗，父子样式都设加粗时仍为加粗；字符样式与段落样式都设加粗时仍按切换规则显示为常规。在编辑器里修改的样式导出 DOCX 时含义不变。

- Table cells in Word 2003–2010 compatibility documents that set "adjust line height to grid height in the table" now follow the section line grid, so their rows are as tall as in Word. The paragraph model now decides whether table-cell paragraphs use the grid.

  在 Word 2003–2010 兼容模式下勾选了“调整表格中的行高以适应网格高度”的文档，表格单元格现在按节的行网格排版，行高与 Word 一致。单元格段落是否参与网格改由段落模型决定。

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The AI assistant can change text case, add or remove phonetic guides, set drop caps with their lines, font and distance, and read, create, change and apply character styles by name.

  AI 助手可以更改大小写、添加或删除拼音指南、按行数、字体和距离设置首字下沉，并按名称读取、新建、修改和套用字符样式。

- Sections can show line numbers and place their text vertically on the page as in Word: line numbers restart on each page or section or run through the document, show every Nth line from any start and can be left out for single paragraphs; text can be centered, bottom-aligned or justified between the margins. Both paint in Canvas and SVG, are set from the Page tab, the paragraph settings or the AI, and round-trip through DOCX.

  分节可以像 Word 一样显示行号并设置页面垂直对齐：行号可每页、每节重新编号或全文连续，可从任意数字开始、每隔几行显示，并可让单个段落不参与编号；正文可在上下页边距之间居中、底端对齐或两端对齐。两者在 Canvas 与 SVG 中显示，可从“页面”功能区、段落设置或 AI 设置，并经 DOCX 往返。

## 0.1.0

### Patch Changes

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- Honor Word's trailing-space wrapping setting and fit Chinese punctuation on tight lines in Classic and its fixed-layout exports. Show the configured page margins when a header or footer occupies part of the text area.

  Classic 和固定版式导出遵循 Word 的行尾空格换行设置，在行宽不足时压缩中文标点空白。页眉或页脚占用正文空间时，编辑器角标显示文档设置的页边距。

- Paragraph formatting is now stored without its unset fields, through one shared normalization used by import, every formatting command and tracked paragraph-property changes. Documents get smaller, formatting reads the same, and changes tracked on paragraphs saved in the earlier form still compare correctly.

  段落格式改为不保存未设置的字段，导入、各格式命令和段落属性修订都经同一个归一化函数。文档更小，格式读取结果不变；按旧格式保存的段落在修订中仍能正确比较。

- Large documents take less memory: table cells build their caret positions only when an interaction queries them, and paragraph, style-text and table-row layout signatures are kept as short digests. On a 177-page document the resident heap drops from 648 to 583 MiB and the peak from 1,373 to 1,265 MiB, with the same layout. `@quirekit/layout` exports `digestQuireLayoutSignature`.

  大文档占用的内存更少：表格单元格的光标位置在交互查询时才生成，段落、样式文字与表格行的排版签名改为保存短摘要。177 页文档的常驻堆从 648 MiB 降到 583 MiB，峰值从 1,373 MiB 降到 1,265 MiB，排版结果不变。`@quirekit/layout` 导出 `digestQuireLayoutSignature`。

- Opening documents with large style sheets uses less memory. Layout caches identify paragraph and table style sheets by a short content digest instead of their full JSON, which reached millions of characters and was copied into every table cache key. `@quirekit/classic-styles-model` exports `digestWordStyleRegistry`.

  打开样式表很大的文档时占用的内存更少。排版缓存改用段落与表格样式表的短内容摘要识别样式表，不再使用完整 JSON；后者可达数百万字符，并被复制进每个表格缓存键。`@quirekit/classic-styles-model` 新增导出 `digestWordStyleRegistry`。

- Paragraphs now honour Word's "Don't add space between paragraphs of the same style": the setting is read from direct formatting and from styles such as List Paragraph, a contextual paragraph drops its spacing toward a neighbour of the same style, and the Paragraph panel offers the checkbox. List items imported from Word no longer show the style's space between them.

  段落支持 Word 的“不在相同样式的段落间增加间距”：从直接格式和“列表段落”等样式读取该设置，开启后与相同样式的相邻段落之间不计本段朝向对方一侧的段距；段落面板提供对应复选框。从 Word 导入的列表项之间不再出现样式规定的段距。

- Word text frames and drop caps now lay out: a framed paragraph leaves the text flow, sits at its frame's width and position, and the following text wraps around it or, for frames that allow no text beside them, continues below. Frames are read from direct formatting and styles and written back with their source spelling; inside table cells they stay in the cell's text, as in Word.

  支持 Word 文本框架与首字下沉：带框架的段落离开正文，按框架的宽度和位置排版，后面的文字从旁边绕过；不允许旁边有文字的框架让正文从其下方继续。框架从直接格式与样式读取，并按源写法写回；表格单元格里的框架段落与 Word 一样按普通段落排版。

- Paragraphs now honour Word's text alignment for characters of different sizes on one line: top, centred and bottom alignment place each run within the line's text instead of on the shared baseline, the setting is read from direct formatting and styles and written back, and the Paragraph panel's Chinese typography group offers it.

  段落支持 Word 的“文本对齐方式”：同一行中大小不同的文字可按顶端、居中、底端对齐，不再一律对齐基线；该设置从直接格式与样式读取并写回，段落面板“中文排版”提供选择。

## 0.0.3

## 0.0.2

### Patch Changes

- Preserve legacy Word document default tab intervals through DOCX and LitAST, and consume them in Classic ordinary text after explicit stops and across hanging indents. Keep plain paragraphs on their existing layout path and share the validated default with numbering.

  保留旧版 Word 文档默认制表间隔并贯通 DOCX、LitAST 与 Classic 普通文字布局，超过显式位置后继续默认网格，悬挂首行优先到缩进边缘；无 Tab 段落保留原布局路径，编号共享同一有效缺省值。

- Merge paragraph tab stops across style and direct formatting by position, consume explicit clear instructions without disabling the document grid, and retain each original layer for editing and DOCX round trips. Keep unsupported list tabs in canonical data without guessing their layout. Remove the obsolete legacy DOC inheritance warning while preserving unsupported-format diagnostics.

  按位置合并样式与直接格式的段落制表位，消费明确清除指令而不关闭文档默认网格，并保留各原始层用于编辑与 DOCX 往返。未支持的列表制表位保存在规范数据中，不猜测其布局。移除已解决的旧版 DOC 继承限制诊断，继续报告未支持格式。

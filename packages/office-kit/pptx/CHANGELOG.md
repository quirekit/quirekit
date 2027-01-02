# @quirekit/office-kit-pptx

## 0.5.4

### Patch Changes

- Keep comment authors, replies, shared masters and internal slide links intact when importing a selection of slides. A missing linked page now stops the import before any pages are added.

  跨文稿导入所选页面时保留批注作者、回复关系、共用母版和页间跳转。缺少跳转目标页时在写入前停止导入。

- Update the cached text of a presentation field with setShapeRunText and a fieldIndex while preserving its identifier, formatting and surrounding text.

  使用 setShapeRunText 和 fieldIndex 更新演示文稿域的显示文字，保留域标识、文字格式及周围内容。

- Group shapes into an existing frame without losing its identity, transform, stacking order or animations when adding or removing diagram rows.

  增删图示项目时可在原有组合内更新形状，保留组合标识、变换、叠放顺序和动画。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- SmartArt picture fills now use the drawing’s own image relationships. They keep the intended picture when the containing slide uses the same relationship ID for another resource. Multi-line labels in saved SmartArt text frames also fit the available height when substitute fonts need more space.

  SmartArt 图片填充现在从图示自身的关系表读取。即使幻灯片上的其他资源使用了相同的关系 ID，预览也能显示正确的图片。替代字体导致多行标签超出已保存的图示文本框时，预览会按可用高度调整字号。

## 0.5.0

### Patch Changes

- Renaming or adding chart series keeps existing trendlines, combination plots and secondary axes. Both editors now support radar, scatter and existing bubble chart data, update the embedded worksheet and preview all 54 standard pattern fills.

  修改或新增图表系列时，保留原有趋势线、组合图类型和次坐标轴。Vue 和 React 编辑器都能编辑雷达图、散点图和已有气泡图的数据，同步更新内嵌工作表，并可选择和预览全部 54 种标准填充图案。

- Preserve other worksheets, formatting and unrelated formulas when editing supported embedded chart data. Unsafe edits keep the presentation and draft intact. Restore keyboard focus when the chart sheet closes, wrap long SmartArt labels in reconstructed diagrams, and honor native group delays and imported straight motion paths in step playback.

  编辑受支持的图表数据时，保留内嵌工作簿的其他工作表、格式和无关公式。无法安全写入时保留原稿与草稿。关闭数据窗口后键盘焦点回到幻灯片。重排 SmartArt 时长标签自动换行，分步播放支持原生动画组延时和导入的直线运动路径。

## 0.4.0

### Patch Changes

- New 16:9 presentations place the title, subtitle and body placeholders in the centre of the slide instead of the left three quarters.

  新建的 16:9 演示文稿中，标题、副标题和正文占位符居中显示，不再挤在幻灯片左侧四分之三的区域。

- Create all supported document types with qo, fill Office templates in batches, query elements and replay self-contained document plans. Edit slide masters, layouts, transitions, animations and groups. Preview pages in HTML or a local viewer, render spreadsheet charts and configure project skills and MCP tools. PowerPoint charts now preserve literal series titles when reading and previewing them.

  qo 支持从空白创建全部已支持的文件类型，批量填充 Office 模板、查询元素和从自包含计划重建文档。新增幻灯片母版、版式、切换、动画及组合操作，支持 HTML 与本机实时预览、工作表图表预览和项目级技能与 MCP 配置。PowerPoint 图表读取和预览可识别直接写入的系列名称。

- The presentation editor and qo now share native Mermaid conversion for six diagram types, including sequence diagrams, Gantt charts and class diagrams. The editor can insert the resulting objects in one undoable step. Updating notes preserves existing objects even when the notes body is missing. qo also preserves more DOCX content during targeted text replacements and restores the page and zoom when a live preview refreshes.

  演示文稿编辑器与 qo 共用六类 Mermaid 图的原生转换能力，新增时序图、甘特图和类图。编辑器可一次插入并撤销整张图。更新缺少正文占位符的备注页时保留原有对象。qo 定点替换 Word 文字时能保留更多原始内容，实时预览刷新后会恢复页码和缩放。

- Draw and edit PowerPoint shapes, rounded corners, outlines and arrows with short qo scripts or structured operations. Discover every shape with `qo help pptx shapes`. The shared presentation engine preserves custom dash patterns and previews sized arrowheads and chart markers. Slide previews prefer locally available fonts named in the deck.

  在 qo 简写脚本和结构化操作中绘制及编辑 PowerPoint 形状、圆角、描边与箭头。使用 `qo help pptx shapes` 查看全部预设。共享演示文稿引擎可读写自定义虚线，预览支持不同尺寸的箭头和图表标记。幻灯片预览优先使用本机可用的文稿指定字体。

- Link modern comment threads to their native slide identifiers and keep the references consistent when duplicating slides or removing the last thread.

  补齐现代批注的页面引用，复制幻灯片和删除最后一条讨论时同步更新引用和锚点。

- The presentation assistant can check a deck or a range for unfinished text, inconsistent titles and chart labels, broken number and unit pairs, font substitution risks, and PPTX issues. Generated slides reuse native layouts and editable placeholders. Stacked columns and bars no longer offer incompatible outside-end labels.

  演示文稿助手支持按整稿或页段审查待补文字、标题与图表标签差异、数字和单位断行、字体替换风险及 PPTX 文件问题。生成的幻灯片可以复用原生版式和可编辑占位符。堆积柱形图和条形图不再提供不兼容的外侧末端标签位置。

- New presentations use `@quirekit/office-kit-pptx` as the default author, last editor and application. Existing presentations keep their document properties.

  新建演示文稿的作者、最后修改者和应用程序默认使用 `@quirekit/office-kit-pptx`，已有文稿保留原文档属性。

- Copy a SmartArt shape within a slide or into another presentation and edit its labels or layout independently in the editor and qo. New diagrams in the editor use free space around existing content when possible.

  在编辑器和 qo 中同页或跨稿复制智能图后，可单独编辑副本的标签和布局。编辑器插入智能图时优先利用页面空白，避开现有内容。

- Set the starting value of a numbered list in the slide editor or qo. Preview Chinese, fullwidth and circled markers and inspect paragraph labels separately from slide text.

  PPT 编辑器和 qo 可设置列表起始编号，预览中文、全角和带圈数字。段落查询可分别读取编号和正文。

- Start object animations at named audio or video bookmarks from the animation pane or qo. The browser show follows playback, including pause, seeking and replay. Keep ordinary clicks separate and protect bookmarks in use.

  从动画面板或 qo 指定音视频书签来启动对象动画。浏览器放映跟随实际播放进度，支持暂停、跳转与重播。单击触发与书签触发相互独立，并保护已被引用的书签。

- Open and edit Strict presentations while keeping the input namespace family on save. Edit native SmartArt labels and reorganize supported hierarchies in the editor and qo. Previews can draw a hierarchy from its nodes. Customize master decorations and text levels or import a design from another deck of the same slide size.

  编辑器和 qo 可读写 Strict 演示文稿，保存时沿用原命名空间。支持修改原生 SmartArt 节点文字、调整组织图等层级结构、按节点预览树形图。可编辑母版装饰和分级文字样式，也可从同尺寸演示文稿导入母版和版式。

- Open presentations with missing numeric master IDs, URI-encoded media declarations or specific untyped media and temporary files. Preserve custom tag lists when importing a design.

  支持打开省略母版数字 ID、媒体类型登记使用 URI 编码，或含特定未登记媒体与临时文件的文稿。导入母版时保留自定义标签列表。

- Create and edit native motion paths in the PowerPoint editor and qo. Adjust control points in the animation pane and retain click triggers, repeats and rewind when editing. Manage multiple slide masters with independent theme colors and fonts. Previews follow the slide's own master, and qo preserves custom designs when rebuilding presentations.

  PPT 编辑器和 qo 可以创建和修改原生动作路径，在动画面板调整控制点后仍保留点击触发、重复和回退设置。支持管理多套母版并分别设置主题色与字体。预览跟随当前页的母版，qo 自动重建时保留自定义设计。

- The slide editor and qo now render saved SmartArt drawings and curved WordArt with the same preview code. Create step-by-step animations for bar and column charts or individual SmartArt nodes. Keep node animations when changing layouts, preserve connectors when reopening PowerPoint files, and account for text intervals and repeats when timing automatic effects.

  PPT 编辑器和 qo 现在共用 SmartArt 绘图和弯曲艺术字预览。柱形图、条形图可以按系列、类别或数据点分步播放，SmartArt 可以逐节点播放。更换布局时保留节点动画，重开 PowerPoint 另存的文件时保留连接线，自动衔接的效果会计入文字间隔与重复时长。

- Draw motion paths directly on a slide and adjust curve handles before committing an edit. Use slide pixel coordinates in qo to create or update a path without replacing its timing.

  在幻灯片上绘制动作路径并调整曲线控制点，确认后可整体撤销。qo 支持按页面像素坐标新建路径或保留原有时序改线。

- Create and edit native SmartArt hierarchies, lists, processes, cycles and grids in the slide editor and qo. Switch between compatible layouts in QuireKit diagrams without losing node identities. Preserve flipped shapes when rendering a saved diagram.

  PPT 编辑器和 qo 支持新建和编辑原生层级图、列表、流程图、循环图和网格。自建图形更换兼容布局时保留节点标识，显示已有图形时保留翻转方向。

- Display diagrams created in the editor or qo in WPS through a compatible group of shapes. Keep their native SmartArt data and update the group when the diagram changes.

  编辑器和 qo 新建的智能图可在 WPS 中通过兼容组合显示。保留原生 SmartArt 数据，编辑图形时同步更新组合。

- Find and replace text in native SmartArt, include diagram labels in word counts and Chinese script conversion, and fill them with qo merge. Preserve formatting across split placeholders and update the cached drawing and compatible group without counting them twice.

  编辑器可查找替换原生智能图形中的文字，字数统计、繁简转换和 qo 模板填充也覆盖节点标签。占位符跨越多个文字片段时保留原有格式，绘图和兼容组合随原生数据一起更新，每处只统计一次。

- Set word and letter animation intervals in the editor and qo. Play native staggered text in previews and slide shows, including reverse order, underline and bold effects. Keep existing triggers and slide content when changing timing.

  编辑器和 qo 可设置逐词、逐字动画的间隔和倒序。预览和放映按原生时序播放文字，支持逐字加下划线和加粗。调整时间时保留原来的触发条件与幻灯片内容。

- Start, reply to, resolve and reopen modern slide comments across the editor and qo. Place comment pins in slide coordinates. Refresh or remove comment summaries without deleting surrounding speaker notes.

  在编辑器和 qo 中新建、回复、解决和重开现代批注，按页面坐标定位批注。更新或移除批注摘要时保留前后的演讲者备注。

- Create editable PowerPoint flowcharts, SmartArt hierarchies and pie charts from selected Mermaid syntax. Native lines can attach to shape connection sites. Check animation and presentation dependencies, edit multilingual Word paragraphs and run reusable guarded XML updates. Shorter help, deferred formula engines and optional Node compilation caching reduce repeated work.

  通过 Mermaid 简写创建可编辑的 PowerPoint 流程图、层级 SmartArt 和饼图。原生连线支持绑定形状连接点。新增演示文稿依赖检查、多语言 Word 段落指令和可复用的 XML 批改。精简命令帮助，按需加载公式引擎，并支持 Node 编译缓存。

- Create editable state and ER diagrams in PowerPoint, route return and skip links around flowchart nodes, and optionally group newly inserted objects for resizing. The editor and CLI share the conversion. The CLI also creates Word flowcharts and flat state diagrams as editable floating shapes with independent arrows.

  在 PowerPoint 中生成可编辑的状态图和实体关系图，流程图回路与跨层连线可绕开中间节点，插入时可将新对象组合以便整体缩放。编辑器和命令行复用同一套转换。命令行还可将流程图和平面状态图生成为 Word 可编辑的浮动形状和独立箭头。

- Classic, the presentation editor and qo now use the same DrawingML paths for WordArt. Curved text follows measured path lengths, and previews respect adjustment handles, sloping sides, reversed rings and multiple bands. PowerPoint previews also use measured ink heights and paragraph alignment when available.

  Classic、演示编辑器和 qo 统一使用 DrawingML 艺术字路径。弯曲文字沿弧长排布，预览能反映调整手柄、斜边、环形背面和多带变形。有实际笔画高度和段落对齐信息时，演示预览也会据此排字。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The PPTX editor ships for the first time: `@quirekit/pptx-editor` opens, edits, presents and saves `.pptx` files in the browser, with an optional AI assistant in `@quirekit/pptx-editor/ai` and one stylesheet in `@quirekit/pptx-editor/styles.css`. The maintained Office Kit packages it builds on are published under MIT: `@quirekit/office-kit-pptx` reads and writes decks, `@quirekit/office-kit-pptx-preview` draws slides and `@quirekit/office-kit-pptx-editor` merges decks and plays animations.

  演示文稿编辑器首次发布：`@quirekit/pptx-editor` 在浏览器里打开、编辑、放映并保存 `.pptx`，可选的 AI 助手在 `@quirekit/pptx-editor/ai`，样式统一为 `@quirekit/pptx-editor/styles.css`。它所依赖的 Office Kit 维护版以 MIT 许可发布：`@quirekit/office-kit-pptx` 读写稿件，`@quirekit/office-kit-pptx-preview` 绘制幻灯片，`@quirekit/office-kit-pptx-editor` 合并稿件并播放动画。

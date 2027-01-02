# @quirekit/office-kit-pptx-preview

## 0.5.4

### Patch Changes

- Keep oversized titles in auto-sized, unwrapped text boxes legible with substitute fonts. Area charts now respect fill opacity and draw each series with its own outline.

  自动文本框禁止换行时，替代字体过宽的标题不再被截断。面积图按系列绘制填充和轮廓，并保留填充透明度。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Show stock prices and sparse surface grids in presentations and imported workbooks using the same price ordering and color scale as Word previews. Preserve gaps and draw positive and negative percentage stacks on their own sides of zero.

  幻灯片和导入的工作簿现可按 Word 预览的价格顺序和色阶显示股价图与曲面图。缺失数据保留原位，百分比堆叠图的正负数分别在零轴两侧计算。

- SmartArt picture fills now use the drawing’s own image relationships. They keep the intended picture when the containing slide uses the same relationship ID for another resource. Multi-line labels in saved SmartArt text frames also fit the available height when substitute fonts need more space.

  SmartArt 图片填充现在从图示自身的关系表读取。即使幻灯片上的其他资源使用了相同的关系 ID，预览也能显示正确的图片。替代字体导致多行标签超出已保存的图示文本框时，预览会按可用高度调整字号。

- Changing a slide background gradient in Vue or React now keeps its intermediate stops, theme colors and opacity. Editing an endpoint also preserves the imported gradient path. The direction control displays custom angles from imported slides. Slide previews now use the page aspect ratio for diagonal gradients and the rectangular page outline for shape gradients.

  在 Vue 和 React 幻灯片编辑器中调整背景渐变时，会保留中间色标、主题色和透明度。修改端点颜色也会保留导入的渐变路径。方向控件会显示文稿中已有的自定义角度。预览中的斜向渐变会按页面宽高投影，随形渐变沿页面矩形边缘绘制。

- Match groups and pictures by their own names in Morph previews and slide shows. Objects with duplicate names now fade without being paired with an unrelated object. A slightly wider fallback font keeps short auto-sized captions on one line.

  平滑切换预览和放映会按组合或图片自身的名称配对。遇到重名对象时保留淡化效果，避免对象移向错误位置。替代字体略宽时，自动适应的单行短标题保持在同一行。

## 0.5.0

### Patch Changes

- Renaming or adding chart series keeps existing trendlines, combination plots and secondary axes. Both editors now support radar, scatter and existing bubble chart data, update the embedded worksheet and preview all 54 standard pattern fills.

  修改或新增图表系列时，保留原有趋势线、组合图类型和次坐标轴。Vue 和 React 编辑器都能编辑雷达图、散点图和已有气泡图的数据，同步更新内嵌工作表，并可选择和预览全部 54 种标准填充图案。

- Preserve other worksheets, formatting and unrelated formulas when editing supported embedded chart data. Unsafe edits keep the presentation and draft intact. Restore keyboard focus when the chart sheet closes, wrap long SmartArt labels in reconstructed diagrams, and honor native group delays and imported straight motion paths in step playback.

  编辑受支持的图表数据时，保留内嵌工作簿的其他工作表、格式和无关公式。无法安全写入时保留原稿与草稿。关闭数据窗口后键盘焦点回到幻灯片。重排 SmartArt 时长标签自动换行，分步播放支持原生动画组延时和导入的直线运动路径。

## 0.4.0

### Patch Changes

- The slide editor and qo now sample both complete curves of unadjusted inner-ring WordArt in PPTX previews. Explicitly measured path endings still take precedence.

  幻灯片编辑器和 qo 预览 PPTX 时，对未调整的内环艺术字沿两条完整曲线分段取样。显式传入的实测路径终点仍然优先。

- Improve the placement of WordArt on elliptical paths and the spacing of three-line buttons in slide previews. For templates with known PowerPoint endpoint measurements, qo can use an optional local `--wordart-profile` file without changing the presentation.

  优化幻灯片预览中椭圆路径上的艺术字定位和三行按钮的基线间距。对已在 PowerPoint 测量过弧线终点的模板，qo 可通过 `--wordart-profile` 选用本地测量文件，原演示文稿保持不变。

- Read Excel cell formatting and select individual properties with `qo get`. Addressed edits now return the values read back from the saved copy. Look up formatting by object and property, create native PowerPoint path gradients, and preview rectangular and polygon fills in both the CLI and the editor.

  `qo get` 支持读取 Excel 单元格格式和按需选择属性。按地址修改时会从另存文件读回实际值。可按对象和属性查格式用法，创建原生 PowerPoint 路径渐变，并在命令行和编辑器中预览矩形与多边形渐变。

- Change text and formatting together with `qo set` in Word, Excel and PowerPoint. Look up a single property, request shorter write receipts and edit native PowerPoint shadows, glow, reflections, gradients and fill opacity. Slide previews preserve ordinary shadows alongside glow, show reflected labels and correct gradient angles in wide shapes.

  `qo set` 现在可以一次修改 Word、Excel 和 PowerPoint 的内容与格式。支持查询单个属性、精简写入回执，以及编辑 PowerPoint 原生外阴影、发光、倒影、渐变和填充不透明度。幻灯片预览修正了发光与外阴影叠加、文字倒影和宽形状的渐变方向。

- Draw and edit PowerPoint shapes, rounded corners, outlines and arrows with short qo scripts or structured operations. Discover every shape with `qo help pptx shapes`. The shared presentation engine preserves custom dash patterns and previews sized arrowheads and chart markers. Slide previews prefer locally available fonts named in the deck.

  在 qo 简写脚本和结构化操作中绘制及编辑 PowerPoint 形状、圆角、描边与箭头。使用 `qo help pptx shapes` 查看全部预设。共享演示文稿引擎可读写自定义虚线，预览支持不同尺寸的箭头和图表标记。幻灯片预览优先使用本机可用的文稿指定字体。

- Set the starting value of a numbered list in the slide editor or qo. Preview Chinese, fullwidth and circled markers and inspect paragraph labels separately from slide text.

  PPT 编辑器和 qo 可设置列表起始编号，预览中文、全角和带圈数字。段落查询可分别读取编号和正文。

- Open and edit Strict presentations while keeping the input namespace family on save. Edit native SmartArt labels and reorganize supported hierarchies in the editor and qo. Previews can draw a hierarchy from its nodes. Customize master decorations and text levels or import a design from another deck of the same slide size.

  编辑器和 qo 可读写 Strict 演示文稿，保存时沿用原命名空间。支持修改原生 SmartArt 节点文字、调整组织图等层级结构、按节点预览树形图。可编辑母版装饰和分级文字样式，也可从同尺寸演示文稿导入母版和版式。

- Create and edit native motion paths in the PowerPoint editor and qo. Adjust control points in the animation pane and retain click triggers, repeats and rewind when editing. Manage multiple slide masters with independent theme colors and fonts. Previews follow the slide's own master, and qo preserves custom designs when rebuilding presentations.

  PPT 编辑器和 qo 可以创建和修改原生动作路径，在动画面板调整控制点后仍保留点击触发、重复和回退设置。支持管理多套母版并分别设置主题色与字体。预览跟随当前页的母版，qo 自动重建时保留自定义设计。

- The slide editor and qo now render saved SmartArt drawings and curved WordArt with the same preview code. Create step-by-step animations for bar and column charts or individual SmartArt nodes. Keep node animations when changing layouts, preserve connectors when reopening PowerPoint files, and account for text intervals and repeats when timing automatic effects.

  PPT 编辑器和 qo 现在共用 SmartArt 绘图和弯曲艺术字预览。柱形图、条形图可以按系列、类别或数据点分步播放，SmartArt 可以逐节点播放。更换布局时保留节点动画，重开 PowerPoint 另存的文件时保留连接线，自动衔接的效果会计入文字间隔与重复时长。

- Create and edit native SmartArt hierarchies, lists, processes, cycles and grids in the slide editor and qo. Switch between compatible layouts in QuireKit diagrams without losing node identities. Preserve flipped shapes when rendering a saved diagram.

  PPT 编辑器和 qo 支持新建和编辑原生层级图、列表、流程图、循环图和网格。自建图形更换兼容布局时保留节点标识，显示已有图形时保留翻转方向。

- Classic, the presentation editor and qo now use the same DrawingML paths for WordArt. Curved text follows measured path lengths, and previews respect adjustment handles, sloping sides, reversed rings and multiple bands. PowerPoint previews also use measured ink heights and paragraph alignment when available.

  Classic、演示编辑器和 qo 统一使用 DrawingML 艺术字路径。弯曲文字沿弧长排布，预览能反映调整手柄、斜边、环形背面和多带变形。有实际笔画高度和段落对齐信息时，演示预览也会据此排字。

- Classic, the slide editor and qo now bend long strokes and closing edges around tight WordArt curves. Slide previews also retain glyph outlines along arcs and account for kerning within a run, including spaces between Latin letters.

  Classic、演示编辑器和 qo 的艺术字长笔画与闭合边现在会沿弧线弯曲。幻灯片预览也会保留沿弧排列的字形轮廓，并在同一段格式的文字中计算字偶间距，包括拉丁字母之间的空格。

- Classic, the slide editor and qo now preserve transparent intersections in warped WordArt by filling overlapping outlines together within each line and paint style. Canvas, SVG, PDF and OFD retain the same even-odd fill rule.

  Classic、演示编辑器和 qo 现在会一同填充同一行内样式一致且相交的艺术字轮廓，让交叉处透出背景。Canvas、SVG、PDF 和 OFD 均保留对应的奇偶填充规则。

- Classic, the slide editor and qo now project letter outlines through WordArt envelopes and fit multiple rows together. Both editors offer all 40 transforms. Classic keeps unwrapped arches on one line and temporarily straightens the active text box so selection and typing follow the visible text.

  Classic、演示编辑器和 qo 现在按字形轮廓绘制艺术字，并统一适配多行变形。两个编辑器都可以选择 40 种变形。Classic 对不换行的拱形文字保留自然行宽，进入编辑时临时展平当前文本框，让选区和输入位置贴合文字。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The PPTX editor ships for the first time: `@quirekit/pptx-editor` opens, edits, presents and saves `.pptx` files in the browser, with an optional AI assistant in `@quirekit/pptx-editor/ai` and one stylesheet in `@quirekit/pptx-editor/styles.css`. The maintained Office Kit packages it builds on are published under MIT: `@quirekit/office-kit-pptx` reads and writes decks, `@quirekit/office-kit-pptx-preview` draws slides and `@quirekit/office-kit-pptx-editor` merges decks and plays animations.

  演示文稿编辑器首次发布：`@quirekit/pptx-editor` 在浏览器里打开、编辑、放映并保存 `.pptx`，可选的 AI 助手在 `@quirekit/pptx-editor/ai`，样式统一为 `@quirekit/pptx-editor/styles.css`。它所依赖的 Office Kit 维护版以 MIT 许可发布：`@quirekit/office-kit-pptx` 读写稿件，`@quirekit/office-kit-pptx-preview` 绘制幻灯片，`@quirekit/office-kit-pptx-editor` 合并稿件并播放动画。

- Column, bar and area charts in the preview now grow their bars from where the category axis crosses the value axis. When the value axis does not include zero, as with values near 300 on an axis starting at 295, bars start at the end of the axis and stay inside the chart instead of reaching below it.

  预览中的柱形图、条形图和面积图改为从分类轴与数值轴的交点开始画柱子。数值轴不含 0 时（例如数值都在 300 左右、纵轴从 295 开始），柱子从轴的起点画起，不再伸出图表。

- Shapes filled with a picture no longer show a lavender backing through the picture's transparent parts in the preview, so a drawing with a transparent background sits directly on the slide.

  预览中用图片填充的形状不再在图片透明处露出淡紫色底，透明背景的插画直接叠在幻灯片上。

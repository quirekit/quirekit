# @quirekit/drawing-geometry

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Thick-thin and thin-thick outlines of shapes have one thick and one thin line, with the thick one outside or inside as in Word, on the page and in PDF and OFD files.

  形状的“由粗到细”和“由细到粗”轮廓按 Word 画成一粗一细两条线，粗线分别在外侧和内侧，页面、PDF 和 OFD 一致。

- A Format shape panel sets a shape's or text box's fill, outline and shadow. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, patterns, outline width, dash, compound type and transparency, and the shadow's color, blur, distance and angle. All eleven standard dashes are kept when a document is saved, and drawn with the standard lengths.

  新增“形状格式”面板，可以设置形状和文本框的填充、轮廓和阴影。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，图案，轮廓的粗细、线型、复合类型和透明度，阴影的颜色、模糊、距离和角度。标准的 11 种线型保存后不再变成别的线型，虚线长度按标准绘制。

- Keep two-finger scrolling separate from zoom across floating controls. Select individual strokes inside frames, edit connector bends and ends, organize reusable groups, and choose sticky-note and web preview styles in Vue and React. The assistant now shows loading feedback immediately, reads the selected objects, lists supported operations, and automatically renders just the selection for visual requests, or the current page when nothing is selected. Applying edits still needs confirmation. Whiteboards, mind map relationships and text warping now share Bézier geometry.

  双指滚动经过悬浮工具栏时继续平移，捏合才缩放。Vue 和 React 白板支持在分区内框选线条、拖动连线端点和弯曲位置、分组整理收藏，以及切换便签和网页预览样式。AI 助手打开时立即显示加载状态，可读取选中的对象、列出支持的操作，模型看图时自动提供发送消息时的选区，仅在未选中对象时提供本页。应用修改仍需确认。白板、导图关系线和艺术字共用贝塞尔几何计算。

- WordArt fill, outline and shadow are set in the Text panel. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, outline width, dash and transparency, and the shadow's color, blur, distance and angle. Rectangular and path gradients are drawn as such instead of as radial ones.

  艺术字的填充、轮廓和阴影在“文本”面板设置。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，轮廓的粗细、线型和透明度，阴影的颜色、模糊、距离和角度。矩形和路径渐变按各自的样子绘制，不再画成径向渐变。

- Text boxes that do not wrap now keep each paragraph on one line and are as wide as that line, as in Word. WordArt between two curves, the square shape included, is stretched over its whole text area, and letters set so tightly that they touch stay solid.

  设为不自动换行的文本框现在每段只排一行，框宽随文字变化，与 Word 一致。“正方形”“波形”等艺术字会铺满整个文字区，字距很小、笔画相连时保持实心。

## 0.4.0

### Patch Changes

- Improve the placement of WordArt on elliptical paths and the spacing of three-line buttons in slide previews. For templates with known PowerPoint endpoint measurements, qo can use an optional local `--wordart-profile` file without changing the presentation.

  优化幻灯片预览中椭圆路径上的艺术字定位和三行按钮的基线间距。对已在 PowerPoint 测量过弧线终点的模板，qo 可通过 `--wordart-profile` 选用本地测量文件，原演示文稿保持不变。

- Classic, the presentation editor and qo now use the same DrawingML paths for WordArt. Curved text follows measured path lengths, and previews respect adjustment handles, sloping sides, reversed rings and multiple bands. PowerPoint previews also use measured ink heights and paragraph alignment when available.

  Classic、演示编辑器和 qo 统一使用 DrawingML 艺术字路径。弯曲文字沿弧长排布，预览能反映调整手柄、斜边、环形背面和多带变形。有实际笔画高度和段落对齐信息时，演示预览也会据此排字。

- Classic, the slide editor and qo now bend long strokes and closing edges around tight WordArt curves. Slide previews also retain glyph outlines along arcs and account for kerning within a run, including spaces between Latin letters.

  Classic、演示编辑器和 qo 的艺术字长笔画与闭合边现在会沿弧线弯曲。幻灯片预览也会保留沿弧排列的字形轮廓，并在同一段格式的文字中计算字偶间距，包括拉丁字母之间的空格。

- Classic, the slide editor and qo now preserve transparent intersections in warped WordArt by filling overlapping outlines together within each line and paint style. Canvas, SVG, PDF and OFD retain the same even-odd fill rule.

  Classic、演示编辑器和 qo 现在会一同填充同一行内样式一致且相交的艺术字轮廓，让交叉处透出背景。Canvas、SVG、PDF 和 OFD 均保留对应的奇偶填充规则。

- Classic, the slide editor and qo now project letter outlines through WordArt envelopes and fit multiple rows together. Both editors offer all 40 transforms. Classic keeps unwrapped arches on one line and temporarily straightens the active text box so selection and typing follow the visible text.

  Classic、演示编辑器和 qo 现在按字形轮廓绘制艺术字，并统一适配多行变形。两个编辑器都可以选择 40 种变形。Classic 对不换行的拱形文字保留自然行宽，进入编辑时临时展平当前文本框，让选区和输入位置贴合文字。

## 0.3.3

### Patch Changes

- Shapes draw gradient and pattern fills, double and triple outlines and outer shadows as Word does, in both Canvas and SVG, and keep them through DOCX import and export. The shape toolbar's new Shape effects menu switches between solid, gradient and pattern fills, picks a gradient direction or pattern, sets single, double or triple lines and turns the shadow on or off.

  形状按 Word 的方式绘制渐变填充、图案填充、双线和三线边框以及外部阴影，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。形状工具栏新增“形状效果”菜单，可以切换纯色、渐变、图案填充，选择渐变方向或图案，设置单线、双线、三线，以及打开或关闭阴影。

- Text boxes support Word text direction: vertical text with upright East Asian characters, and text rotated 90° or 270°. DOCX import and export keep the direction, both Canvas and SVG draw it, and the text box context menu switches it.

  文本框支持 Word 的文字方向：东亚字直立的竖排，以及整体旋转 90° 或 270°。DOCX 导入导出保留方向，Canvas 与 SVG 都能绘制，文本框右键菜单可以切换。

- WordArt text transforms such as arches, circles and waves are drawn in Canvas and SVG. DOCX import and export keep the transform, and the text box context menu changes it.

  艺术字的文字变形（弯弧、圆、波形等）在 Canvas 与 SVG 中绘制，DOCX 导入导出保留变形，文本框右键菜单可以更换。

## 0.3.2

### Patch Changes

- Floating pictures and shapes placed by alignment can now be dragged with any wrapping style; the drop keeps the same reference and stores the new offset. Switching between moving with text and fixing on the page rebases both axes without moving the object, DOCX export no longer fails for a page-placed object set to move with text, and a new More Layout Options dialog edits the horizontal and vertical reference and offset.

  按对齐方式定位的浮动图片与形状在任何环绕方式下都能拖动，放手后保留原定位基准并写入新偏移。切换“随文字移动”与“固定在页面上”时两个方向都换算基准、位置不变；按页面定位的对象改为随文字移动后导出 DOCX 不再失败；新增“其他布局选项”对话框，可修改水平、垂直定位基准与偏移。

## 0.3.1

## 0.3.0

### Patch Changes

- Attach worksheet connector endpoints to native shape connection sites. Bound endpoints follow moving, resizing, and rotating shapes. Bindings travel through workbook history, collaboration, AI review, exports, and native XLSX.

  工作表连接符的端点可以吸附到图形连接点，随图形移动、缩放和旋转。连接关系参与撤销、协作、AI 审阅、导出和原生 XLSX 保存。

- Add editable worksheet lines and connectors with directional end markers, drag handles and native XLSX round-tripping. Their appearance and position also carry through image and PDF output, collaboration, undo and AI review.

  支持在工作表内插入、编辑和保存带端点标记的直线、肘形和曲线连接符。端点与折弯手柄可拖动，绘图支持图片和 PDF 输出、协作同步、撤销及 AI 审阅。

- Rotate worksheet shapes, text boxes and floating pictures around their centers. Preserve the angle in workbook history, collaboration, XLSX and visual exports, and expose it to the assistant through the same workbook commands.

  支持形状、文本框和浮动图片绕中心旋转。工作簿历史、协作、XLSX 和视觉导出保留角度，助手通过相同的工作簿命令读写角度。

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Word shape groups, drawing canvases and SmartArt whose freeform shapes carry formula guides now display instead of showing a placeholder. Custom geometry is evaluated by the same formula engine as the preset shapes, including guide-valued coordinates and arcs; the original XML is still written back on export. `@quirekit/drawing-geometry` exports `resolveDrawingCustomGeometry` for geometry programs authored inside a document.

  Word 形状组、绘图画布和 SmartArt 中带公式的自由形状现在能显示出来，不再只剩占位框。自定义几何与预设形状使用同一套公式求值，支持以公式表示的坐标和圆弧；导出仍写回原始 XML。`@quirekit/drawing-geometry` 新增 `resolveDrawingCustomGeometry`，用于求值文档自带的几何程序。

- Lines and connectors now draw their arrowheads (triangle, stealth, open arrow, diamond and oval) at the sizes Word uses, and keep them through DOCX import and export. Flowcharts and diagrams built from arrow lines, empty effect lists, hidden extension effects or flipped connectors in scaled groups now import as editable shapes instead of placeholder boxes, and legacy `.doc` files keep more shape types and the straight lines inside groups.

  线条和连接线现在会按 Word 的尺寸绘制箭头（三角、燕尾、开放箭头、菱形和圆点），DOCX 导入导出也会保留。用箭头线组成的流程图和示意图，以及带空效果列表、隐藏扩展效果或在缩放组合中翻转的连接线，导入后成为可编辑图形，不再显示为占位框；旧版 `.doc` 文件也保留更多形状类型和组合中的直线。

- Measure eligible rectangular drawing text boxes before positioning them. Shape auto-fit grows the frame to keep text visible and respects explicit line breaks. DOCX round trips retain the authored dimensions and fitting settings.

  先测量支持自动贴合的矩形文本框，再确定其位置。框可随文字增长并保留显式换行，DOCX 往返保留源尺寸和贴合设置。

- `@quirekit/editor-ui` adds the `./formatting`, `./vue/object` and `./vue/floating-panel` subpaths, which load neither the document core nor the view engine; the package root and `./vue` still export the same names. The object frame now uses `resizeDrawingFrame` and `rotateDrawingFrame`, which move from the view engine into `@quirekit/drawing-geometry` together with `moveDrawingFrame`; the view engine's drawing controller keeps its behaviour and calls them.

  `@quirekit/editor-ui` 新增 `./formatting`、`./vue/object`、`./vue/floating-panel` 子入口，不加载文档内核与视图引擎；包根与 `./vue` 仍导出相同名称。对象外框改用从视图引擎移入 `@quirekit/drawing-geometry` 的 `resizeDrawingFrame`、`rotateDrawingFrame`（另有 `moveDrawingFrame`），视图引擎的绘图控制器行为不变，改为调用它们。

- Pictures now show, import and export their outline and fill. As in Word, the outline is drawn entirely outside the picture frame without changing layout, and the fill lies behind the image. DOCX reads and writes them in `pic:spPr`; frameless pictures export unchanged, and styles that cannot be represented are approximated with a warning.

  图片支持显示、导入和导出边框与填充。与 Word 一致，边框整条画在图片框外、不改变排版，填充位于图片下方。DOCX 在 `pic:spPr` 中读写；无边框图片的导出不变，无法表达的样式近似处理并给出警告。

- Share the grouped shape catalog through `drawingShapeCatalog` in `@quirekit/drawing-geometry`, and its thumbnails and gallery through `createDrawingShapePreview` and `EditorUIShapeGallery` (`@quirekit/editor-ui/vue/shapes`). The Classic shape picker now uses them and behaves as before.

  分组形状目录改由 `@quirekit/drawing-geometry` 的 `drawingShapeCatalog` 提供，缩略图与图库改由 `createDrawingShapePreview` 与 `EditorUIShapeGallery`（`@quirekit/editor-ui/vue/shapes`）提供；Classic 形状选择器改用它们，行为不变。

- Pictures whose content cannot be displayed now show a designed placeholder that states the reason — the image file is missing, its format is not supported, or it could not be read — in the interface language, instead of a gray "preserved object" box. Imported Word pictures keep their size, position and description; images that fail to load at run time use the same placeholder, and PDF export draws it without a caption. Image commands gain an optional `unavailable` reason, and hosts can supply their own captions through `unavailableImageCopy`.

  无法显示内容的图片现在显示专门设计的默认图，并按界面语言说明原因：图片资源缺失、图片格式不受支持或图片无法读取，不再是写着“已保留的对象”的灰框。导入的 Word 图片保留原尺寸、位置与描述；运行时加载失败的图片使用同一默认图，PDF 导出画不带文字的默认图。图片命令新增可选的 `unavailable` 原因，宿主可通过 `unavailableImageCopy` 提供自己的文案。

- Display the supported shapes and text of retained Word drawing groups at their original anchor and keep the native group on export. Inherit shape text color from the drawing theme while honoring paragraph and run formatting.

  Classic 按原锚点显示 Word 组合绘图中可解析的形状和文字，导出时保留原生组合。形状内文字继承绘图主题默认色，并尊重段落和字符的显式格式。

## 0.0.3

## 0.0.2

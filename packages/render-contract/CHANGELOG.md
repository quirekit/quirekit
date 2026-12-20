# @quirekit/render-contract

## 0.4.0

### Patch Changes

- Classic, the slide editor and qo now preserve transparent intersections in warped WordArt by filling overlapping outlines together within each line and paint style. Canvas, SVG, PDF and OFD retain the same even-odd fill rule.

  Classic、演示编辑器和 qo 现在会一同填充同一行内样式一致且相交的艺术字轮廓，让交叉处透出背景。Canvas、SVG、PDF 和 OFD 均保留对应的奇偶填充规则。

## 0.3.3

### Patch Changes

- Shapes draw gradient and pattern fills, double and triple outlines and outer shadows as Word does, in both Canvas and SVG, and keep them through DOCX import and export. The shape toolbar's new Shape effects menu switches between solid, gradient and pattern fills, picks a gradient direction or pattern, sets single, double or triple lines and turns the shadow on or off.

  形状按 Word 的方式绘制渐变填充、图案填充、双线和三线边框以及外部阴影，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。形状工具栏新增“形状效果”菜单，可以切换纯色、渐变、图案填充，选择渐变方向或图案，设置单线、双线、三线，以及打开或关闭阴影。

- Table cells with Word stripe or cross shading patterns now show the pattern in both Canvas and SVG rendering instead of a flat color, and the table settings cell tab lets you pick a shading pattern and its color.

  表格单元格的 Word 横线、竖线、斜线与网格底纹图案现在在 Canvas 与 SVG 渲染下都按图案显示，不再平涂成单色；表格设置的单元格页可以选择底纹图案及其颜色。

- Text draws Word's text fill, text outline and text shadow effects, including gradient and hollow WordArt text, in both Canvas and SVG, and keeps them through DOCX import and export. The text panel's new WordArt effects section sets the fill, outline and shadow of the selected text.

  文字按 Word 的方式绘制文本填充、文本轮廓和文字阴影效果，包括渐变艺术字和空心字，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。文字面板新增“艺术字效果”分组，可以设置所选文字的填充、轮廓和阴影。

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- OFD preview and PDF export share text positioning. PDF export preserves searchable invoice text with embedded, local or substitute fonts, draws explicit glyph mappings with their original Unicode, and retains physical stroke widths and joins. The editor groups repeated export differences by page and cause.

  OFD 预览与 PDF 导出共用文字定位。导出可通过内嵌、本机或替代字体保留发票原文和搜索能力，按指定字形重绘并保留其 Unicode 映射，正确输出物理线宽和连接样式。编辑器按页和具体原因合并重复的导出差异提示。

- Pictures whose content cannot be displayed now show a designed placeholder that states the reason — the image file is missing, its format is not supported, or it could not be read — in the interface language, instead of a gray "preserved object" box. Imported Word pictures keep their size, position and description; images that fail to load at run time use the same placeholder, and PDF export draws it without a caption. Image commands gain an optional `unavailable` reason, and hosts can supply their own captions through `unavailableImageCopy`.

  无法显示内容的图片现在显示专门设计的默认图，并按界面语言说明原因：图片资源缺失、图片格式不受支持或图片无法读取，不再是写着“已保留的对象”的灰框。导入的 Word 图片保留原尺寸、位置与描述；运行时加载失败的图片使用同一默认图，PDF 导出画不带文字的默认图。图片命令新增可选的 `unavailable` 原因，宿主可通过 `unavailableImageCopy` 提供自己的文案。

## 0.0.3

## 0.0.2

# @quirekit/office-kit-pptx-preview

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

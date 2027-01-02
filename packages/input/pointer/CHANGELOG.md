# @quirekit/pointer

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Share Classic click tracking through a document-independent pointer package and expose lightweight word segmentation. Align OFD word, paragraph and table-cell multi-click selection, preserving ranges on pointer release. Keep glyph-path rendering while correcting physical page scaling and projecting crisp carets across zoom and device pixel ratios without opacity-animation resampling.

  将 Classic 连续点击计数抽为独立指针包，并提供轻量分词入口。OFD 复用词、段落及单元格的多击选择规则，松开鼠标后保留扩展选区。继续使用字形路径绘制，修正页面物理比例，并在缩放和不同设备像素密度下绘制清晰光标，避免透明度动画造成二次采样。

- Four editor-independent helpers are now published: `@quirekit/extension-authoring` for extension options and command descriptions, `@quirekit/field-formula` for field codes and table formulas, `@quirekit/pointer` for counting consecutive clicks, and `@quirekit/seal` for drawing seal and name-stamp artwork as SVG or PNG.

  四个与编辑器无关的工具包开始发布：`@quirekit/extension-authoring` 处理扩展选项与命令说明，`@quirekit/field-formula` 解析域代码并计算表格公式，`@quirekit/pointer` 统计连续点击次数，`@quirekit/seal` 把印章与名章的外观画成 SVG 或 PNG。

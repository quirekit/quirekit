# @quirekit/render-contract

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

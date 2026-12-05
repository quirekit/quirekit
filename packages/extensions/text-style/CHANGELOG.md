# @quirekit/extension-text-style

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The AI assistant can set hidden text, outline, shadow, emboss and engrave effects, complex-script fonts, sizes, bold and italic, paragraph tab stops and East Asian line-layout switches.

  AI 助手可以设置隐藏文字、空心、阴影、阳文和阴文效果，复杂文种的字体、字号、加粗与倾斜，以及段落制表位和中文版式开关。

## 0.1.0

### Patch Changes

- Share popover sizing between Classic and the OFD editor. `EditorListPresetGallery` gains a `width` option (`compact` by default, `wide` for document toolbars) and the underline gallery ships the `qk-editor-underline-popup` surface width, replacing Classic-only rules. Word's highlighter palette moves to `@quirekit/renderer/text-decoration` and is re-exported unchanged by `@quirekit/extension-text-style`; the OFD editor exposes it as `ofdHighlightPaletteRows`.

  Classic 与 OFD 编辑器共用弹层尺寸。`EditorListPresetGallery` 新增 `width` 选项（默认 `compact`，文档工具栏用 `wide`），下划线图库提供 `qk-editor-underline-popup` 弹层宽度，取代仅 Classic 使用的样式规则。Word 荧光笔调色板移入 `@quirekit/renderer/text-decoration`，`@quirekit/extension-text-style` 原样再导出；OFD 编辑器以 `ofdHighlightPaletteRows` 提供。

- Text can be raised or lowered by a number of points, as Word's Font › Position does: the value is read from and written to DOCX, the run is drawn at the offset and a large raise or lowering makes room in the line, the Text panel offers a Position field, and tracked formatting changes record and describe it.

  文字支持按磅提升或降低，与 Word“字体 → 位置”一致：DOCX 读写该设置，绘制时按偏移移动文字，偏移较大时行高随之增加；文本面板提供“位置”输入，格式修订会记录并在审阅中显示。

- Display imported DOCX run symbols in their own fonts and preserve the native font and character code on export.

  使用行内符号自身的字体显示导入的 DOCX，并在导出时保留原生符号的字体和字符代码。

## 0.0.3

### Patch Changes

- Export `TextStyleAttributeExtensionOptions` and `WhiteboardStorage`, so extensions built on these packages can emit their own type declarations.

  导出 `TextStyleAttributeExtensionOptions` 与 `WhiteboardStorage`，基于这两个包扩展的代码可以正常生成自己的类型声明。

## 0.0.2

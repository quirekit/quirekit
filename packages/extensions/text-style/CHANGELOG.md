# @quirekit/extension-text-style

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Grow Font and Shrink Font now step from the size text is shown at: text without a direct size starts from the size its paragraph style gives it rather than from 12 pt, so 11 pt body text grows to 12 pt and shrinks to 10 pt. Editors that give FontSize no `resolveInheritedFontSize` keep stepping from 12 pt.

  增大字号、减小字号现在从文字实际显示的字号算下一档：没有直接设字号的文字从段落样式给的字号起算，不再按 12 磅，所以 11 磅正文增大到 12 磅、减小到 10 磅。没有给 FontSize 设 `resolveInheritedFontSize` 的编辑器仍从 12 磅起算。

- Text marked with the automatic color in a DOCX now shows in the automatic color even when its paragraph style has a color of its own, and saves back as automatic.

  DOCX 里设为“自动”颜色的文字，即使所在段落样式另有颜色，也按自动颜色显示，保存时仍写回“自动”。

- Text with a solid Word text fill is now drawn in the color and opacity of that fill, as in Word. Choosing a font color removes the solid fill from the selected text so that the new color shows.

  带纯色“文本填充”的 Word 文字现在按填充的颜色和不透明度绘制，与 Word 一致。改字体颜色时会去掉所选文字的纯色填充，新颜色能直接看到。

- WordArt fill, outline and shadow are set in the Text panel. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, outline width, dash and transparency, and the shadow's color, blur, distance and angle. Rectangular and path gradients are drawn as such instead of as radial ones.

  艺术字的填充、轮廓和阴影在“文本”面板设置。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，轮廓的粗细、线型和透明度，阴影的颜色、模糊、距离和角度。矩形和路径渐变按各自的样子绘制，不再画成径向渐变。

- Letters are kerned only where the document turns kerning on, adjacent full-width punctuation is squeezed only in kerned text, a line gives up at most 0.59 of a character to keep its last mark, and spaces beside Chinese text are half a character wide when the document balances full-width and half-width characters. Line breaks in imported Word documents move accordingly.

  只有文档开启了字距调整的文字才调整西文字距、挤压相邻全角标点；一行最多让出 0.59 个字宽来收进行末标点；文档开启“平衡全角半角字符宽度”时，中文旁的空格为半个汉字宽。导入的 Word 文档换行位置随之变化。

## 0.4.0

### Patch Changes

- Classic keeps text with a shared DOCX width on one line across formatting changes, including compressed headings with extra spacing after the last character. Changing the character scale releases the shared width and applies the new percentage to the selection. Undo restores the original width.

  Classic 导入 DOCX 时，同一组“调整宽度”的文字会整组排版，即使字距或颜色不同，压缩标题的末字也不会单独换行。手动修改字符缩放时会解除该组定宽，只改变选中文字的比例。撤销可恢复原来的定宽。

- Restoring the original character width percentage on a full fitted heading brings back its DOCX width. Classic now labels this setting “Character width scale”. Repeated header and footer text boxes show each page’s number and center auto-sized labels using their actual width. A standalone page break at the bottom of a page no longer creates an extra blank page.

  选中整组定宽标题并将字宽百分比改回原值时，Classic 会恢复 DOCX 的原始定宽。设置名称改为“字符宽度缩放”。页眉页脚文本框按页显示页码，自动宽度的居中标签按实际内容对齐。页底独立的分页符不再额外产生空白页。

## 0.3.3

### Patch Changes

- Text draws Word's text fill, text outline and text shadow effects, including gradient and hollow WordArt text, in both Canvas and SVG, and keeps them through DOCX import and export. The text panel's new WordArt effects section sets the fill, outline and shadow of the selected text.

  文字按 Word 的方式绘制文本填充、文本轮廓和文字阴影效果，包括渐变艺术字和空心字，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。文字面板新增“艺术字效果”分组，可以设置所选文字的填充、轮廓和阴影。

## 0.3.2

### Patch Changes

- Character borders from Word (`w:bdr`) now display around the text: adjacent runs with the same border share one box, and double borders paint both lines in Canvas and SVG. The border is kept as a `textBorder` attribute on the textStyle mark and written back on export.

  Word 的字符边框（`w:bdr`）现在会显示在文字周围：相邻且边框相同的文字共用一个框，双线边框在 Canvas 与 SVG 中都画出两条线。边框作为 textStyle 标记的 `textBorder` 属性保存，导出时写回。

- Imported Word runs that name their font through the document theme (such as minorHAnsi or majorEastAsia) now display the theme fonts, including the East Asian script font, and export the theme reference unchanged unless the font is edited.

  导入的 Word 文字若通过文档主题指定字体（如 minorHAnsi、majorEastAsia），现在按主题字体显示（含东亚字体），未修改字体时导出原样保留主题引用。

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

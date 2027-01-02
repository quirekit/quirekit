# @quirekit/extension-horizontal-rule

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- A horizontal rule inserted or deleted with changes tracked in a Word file is now listed as a change that can be accepted or rejected, alone or with all others, and saved back as Word writes it. Deleting a rule another reviewer inserted keeps their insertion pending under the deletion.

  Word 文件里在修订状态下插入或删除的水平线，现在会列为一条修订，可以单独或全部接受、拒绝，存盘后仍是 Word 的写法。删除别人插入的水平线时，对方的插入仍留在删除之下待决定。

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- Unedited Word documents keep three more details on export: a horizontal rule written as a paragraph bottom border keeps its source border, including an automatic color; a picture whose source name is empty stays unnamed; and a comment reference stays where the source placed it when another comment's range ends between it and its own range end.

  未编辑的 Word 文档导出时再保留三处细节：以段落下边框写成的水平线按源文件写回边框（包括自动颜色）；源文件名称为空的图片不再补写名称；另一条批注的范围终点隔开批注引用与其范围终点时，引用保持在源文件中的位置。

- Unedited Word documents keep two more details on export: a horizontal rule keeps its source paragraph style, alignment and indents instead of taking the QuireKit rule style, and a form field's name bookmark stays inside the field code, right after the field's begin marker. Range markers record the new `field-code` placement for consumers that carry them.

  未编辑的 Word 文档导出时再保留两处细节：水平线保留源段落的样式、对齐和缩进，不再套用 QuireKit 水平线样式；表单域的名称书签留在域代码内、紧跟域起始标记之后。范围标记新增 `field-code` 位置取值，供保存标记位置的使用方往返。

## 0.1.0

### Patch Changes

- Move the horizontal-rule presets and style normalization to `@quirekit/extension-authoring` (re-exported unchanged by `@quirekit/extension-horizontal-rule`), and add `EditorHorizontalRuleGallery`, `EditorSymbolPicker` and `editorSymbolGroups` to `@quirekit/editor-ui`, the Classic divider gallery and symbol picker for editors that do not use ProseMirror.

  将分隔线预设与样式规范化移到 `@quirekit/extension-authoring`（`@quirekit/extension-horizontal-rule` 原样再导出），并在 `@quirekit/editor-ui` 新增 `EditorHorizontalRuleGallery`、`EditorSymbolPicker` 与 `editorSymbolGroups`，供不使用 ProseMirror 的编辑器复用 Classic 的分隔线图库与符号面板。

## 0.0.3

## 0.0.2

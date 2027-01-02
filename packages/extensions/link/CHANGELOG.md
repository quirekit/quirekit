# @quirekit/extension-link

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

- Word round trips now keep what the editor did not change through one mechanism. On import, each paragraph, run, section and picture container is regenerated from the model and its source is kept only when the two differ; on export, a three-way merge writes the source wherever the model is unchanged and replaces only changed fields, with attributes that form one field under ECMA-376 (a color and its theme color, a spacing value and its line count) replaced together. Consecutive content with the same link is written as one hyperlink that keeps its tooltip and history attributes, typed OOXML elements keep attributes outside their schema, picture drawing ids survive while they stay unique, and linked pictures are written back as external links instead of being dropped.

  Word 往返现在由同一套机制保留编辑器未改动的内容。导入时段落、run、节与图片容器都用模型重新生成一次，与源不同时才保留源；导出时三方合并在模型未变处写源、只替换改动的字段，按 ECMA-376 构成同一字段的属性（颜色与主题色、间距值与行数值）一起替换。相邻同链接的内容写成一个超链接并保留提示与历史属性，`CT_*` 元素保留 schema 之外的属性，图片绘图编号在仍唯一时保留，外部链接图片按外部链接写回而不再丢失。

- Move the hyperlink target and display-text policy (`normalizeLinkHref`, `isAllowedLinkHref`, `normalizeLinkDisplayText` and their limits) into the editor-neutral `@quirekit/extension-authoring`, so the OFD editor validates links exactly like Classic. `@quirekit/extension-link` re-exports them unchanged.

  把超链接地址与显示文字策略（`normalizeLinkHref`、`isAllowedLinkHref`、`normalizeLinkDisplayText` 及其上限）移入不依赖编辑器的 `@quirekit/extension-authoring`，OFD 编辑器与 Classic 使用同一校验。`@quirekit/extension-link` 原样再导出。

## 0.0.3

## 0.0.2

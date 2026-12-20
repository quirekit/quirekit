# @quirekit/classic-revision-contract

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Unedited Word round trips keep more source detail. Bookmark, comment and permission ranges that sit between blocks, between table cells or between table rows are written back where they stood, and a comment reference that stands apart from its range end is no longer written twice. Revisions keep Word's UTC timestamp (`w16du:dateUtc`), and a paragraph-property revision resolved in the editor is no longer replayed from the source. A list that restarts on its first paragraph keeps its own numbering instance, and a numbered paragraph that leaves its level implicit keeps doing so. Fields wholly inside a hyperlink stay inside it while a table of contents stays outside its entry links. An empty paragraph inside a bordered group is no longer read as a horizontal rule. Symbol runs keep their own font slots, note references use the styles part's reference style, soft and non-breaking hyphens are written back as Word characters, and run content the editor does not model, such as positional tabs and annotation marks, travels through the editor unchanged with its run properties.

  未编辑的 Word 往返保留更多原文细节。位于块之间、表格单元格之间或表格行之间的书签、批注与权限范围写回原处；与范围结束分开的批注引用不再重复写出。修订保留 Word 的 UTC 时间戳（`w16du:dateUtc`），在编辑器中已接受或拒绝的段落属性修订不再从原文写回。在首段就重新编号的列表沿用自己的编号实例，未写级别的编号段落保持不写。完全位于超链接内的域留在超链接内，目录域则留在各条目链接之外。带边框段落组中的空段落不再被识别为水平线。符号 run 保留自己的字体槽，脚注尾注引用使用样式部件中的引用样式，可选连字符与不间断连字符按 Word 字符写回，编辑器不建模的 run 内容（如位置制表符、批注标记）连同 run 属性原样经过编辑器。

## 0.0.3

## 0.0.2

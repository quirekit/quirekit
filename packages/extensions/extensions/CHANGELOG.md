# @quirekit/extensions

## 0.5.4

## 0.5.3

## 0.5.2

### Patch Changes

- Undo a backup import in the block editor again. Since 0.5.1 any full document replacement cleared the undo history, including replacements recorded with `addToHistory: true`. Those now stay undoable, while opening another document still starts a fresh history.

  块编辑器导入备份后可以再次撤销。0.5.1 起，整篇替换都会清空撤销历史，连用 `addToHistory: true` 要求记录的替换也不例外。现在这类替换可以撤销，打开另一份文档仍然从空的历史开始。

## 0.5.1

### Patch Changes

- Opening another document with `replaceDocument()` now clears undo and redo in the default history extension. If opening fails, the current history stays intact. Edits made with `setContent()` remain undoable.

  默认撤销扩展在 `replaceDocument()` 成功打开另一份文档后清空撤销和重做记录。打开失败时保留当前历史。用 `setContent()` 替换正文仍可撤销。

## 0.5.0

### Patch Changes

- Typing a web address such as `https://…` at the start of a sentence no longer capitalizes it to `Https`.

  在句首键入 `https://…` 这类网址时，不再被自动改成 `Https` 开头。

- A block that cannot be dropped where the pointer is says why on the drag preview, including when it is carried out of its own cell, text box or header.

  拖动的块放不到指针处时，拖动预览上写明原因，包括拖出所在的单元格、文本框或页眉页脚。

- `changeTextCase` now returns false for a mode it does not know, in both `can()` and execution, instead of throwing.

  `changeTextCase` 收到不认识的模式时，`can()` 和执行都返回 false，不再抛出异常。

- The format painter stays on after a click that changes no text, instead of being used up by a click on blank space; the next selection still gets the format. Trees no longer fade the text color of the selected row, so scrolling never shows two outline headings highlighted at once.

  点空白处或只移动光标时，格式刷不再被用掉，下一次选中文字仍会刷上格式。树形列表的选中文字不再做颜色渐变，滚动时大纲不会出现两项同时变蓝。

## 0.4.0

## 0.3.3

## 0.3.2

### Patch Changes

- Classic can now remove only direct formatting, as Word's Ctrl+Space and Ctrl+Q do: the new `resetCharacterFormatting()` and `resetParagraphFormatting()` commands keep paragraph styles such as Heading 1, while Clear formatting still matches Word's Clear All Formatting. Both are bound to Ctrl+Space and Ctrl+Q and appear in the text context menu under Clear formatting.

  Classic 现在可以像 Word 的 Ctrl+Space 与 Ctrl+Q 一样只去掉直接格式：新命令 `resetCharacterFormatting()` 与 `resetParagraphFormatting()` 保留标题 1 等段落样式，“清除格式”仍对应 Word 的“清除所有格式”。两条命令绑定 Ctrl+Space 与 Ctrl+Q，并出现在文本右键菜单的“清除格式”子菜单中。

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The AI assistant can change text case, add or remove phonetic guides, set drop caps with their lines, font and distance, and read, create, change and apply character styles by name.

  AI 助手可以更改大小写、添加或删除拼音指南、按行数、字体和距离设置首字下沉，并按名称读取、新建、修改和套用字符样式。

## 0.1.0

### Patch Changes

- Add Change Case to the OFD editor with Classic's seven modes. The selection, or the word at the caret, is rewritten with whole-paragraph word and sentence context; direct character formats, paragraph identities and the selection direction survive length-changing mappings, and cross-object ranges commit atomically as one undo step. The conversion now lives in the editor-neutral `@quirekit/renderer/text-case` entry, which `@quirekit/extensions` re-exports unchanged.

  为 OFD 编辑器新增与 Classic 相同七种模式的“更改大小写”。选区或光标所在单词按整段的词首与句首上下文改写；即使映射改变文字长度，也保留直接字符格式、段落身份与选区方向；跨对象范围原子提交并只占一步撤销。转换算法移入不依赖编辑器的 `@quirekit/renderer/text-case` 入口，`@quirekit/extensions` 原样再导出。

## 0.0.3

## 0.0.2

### Patch Changes

- The Block editor now declares how its content merges in collaboration, and block identities are no longer rewritten when a peer receives a collaborative change. Numbering and table merge rules live in the shared models, so Classic and Block use the same ones.

  Block 编辑器现在声明了协同时内容如何合并，成员收到协同改动时不再改写块身份。编号与表格的合并规则放在共享模型包中，Classic 与 Block 共用。

- The undo-redo extension adds a `clearHistory` command that forgets every undo and redo step without changing the document, for hosts that replace or withdraw local work, such as a collaboration reset.

  撤销重做扩展新增 `clearHistory` 命令，在不改动文档的前提下清空全部撤销与重做步骤，供协同重置等替换或撤回本地内容的宿主使用。

- Typing in long documents does less work per keystroke. The delete observer no longer replays a transaction that removed nothing, and the block catalog collects block facts on first use instead of on every document change.

  长文档中每次按键的计算量更小：删除观察器不再重放未删除任何内容的事务，块目录改为首次读取时才收集块信息，而不是每次文档变化都重建。

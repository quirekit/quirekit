# @quirekit/incremark-core

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Vue and React readers now use the same rich prose components and localized code controls. Custom code renderers and safe HTML children stay inside collapsible source blocks, and streamed formulas and diagrams update their existing previews in place.

  Vue 和 React 阅读视图统一使用富文本组件和本地化代码控件。可折叠的代码块会保留自定义代码渲染和净化后的 HTML 子节点。流式更新公式和图形时会复用当前预览。

- React Markdown uses the shared reading styles and components, comment threads and file actions. Open embedded diagrams and tables for editing, review history and choose an export template in the workspace.

  React Markdown 复用阅读样式与组件、批注会话和文件操作。可在工作区编辑内嵌图形及表格、查看历史记录并选择导出模板。

## 0.4.0

### Patch Changes

- Markdown headings may have a tab after `#`, and a table delimiter row may end with spaces, following CommonMark and GitHub.

  Markdown 标题的 `#` 后面可以是制表符，表格分隔行末尾可以有空格，与 CommonMark 和 GitHub 一致。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2

### Patch Changes

- Enter in a table cell breaks the line inside the cell, written as `<br>` in GFM; the break reads as a line break, moves and deletes as one character, and renders as a line break in reading views without the HTML opt-in. Tab in the last cell still adds a row.

  在表格单元格里按回车会在格内换行，GFM 中写作 `<br>`；它显示为换行，光标移动和删除时视为一个字符，阅读视图无需开启 HTML 也会渲染为换行。在最后一格按 Tab 仍会新增一行。

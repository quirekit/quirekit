# @quirekit/extension-search

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Use ClassicEditor for an embedded React ribbon or ClassicEditorWorkspace for document naming, local files and zoom. Both support paged Canvas and SVG editing, formatting, insertion and search. Import the Classic React stylesheet alongside UI and Editor UI. DOCX actions are available when a host supplies a converter. Vue and React share text command definitions and search rules.

  React 嵌入版 ClassicEditor 和带文档标题、本地文件菜单与缩放的 ClassicEditorWorkspace 共用分页编辑、文字格式、插入和查找替换功能。除 UI 和 Editor UI 样式外还需引入 Classic React 的样式。宿主提供转换器后可使用 DOCX 文件操作。Vue 与 React 共用文字命令定义和查找规则。

- With tracked changes on, each replacement of Replace All is now its own change, listed and accepted or rejected alone, while one undo still takes them all back. Commands that make several separate edits in one transaction declare them with `setQuireEditStarts`.

  开着修订时，“全部替换”的每一处各是一条修订，可以单独接受或拒绝，一次撤销仍全部还原。一个事务里做几处互不相干的修改的命令，用 `setQuireEditStarts` 写明每一处从哪一步开始。

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2

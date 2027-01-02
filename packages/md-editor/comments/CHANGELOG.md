# @quirekit/md-editor-comments

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- The Markdown editor exposes file and comment actions through the React ref. Opening a document comment on touch screens closes the discussion list and focuses the composer in both products.

  Markdown 的 React 引用支持文件和批注操作。触屏上添加全文评论时，两个框架都会收起讨论列表并聚焦输入框。

- React Markdown uses the shared reading styles and components, comment threads and file actions. Open embedded diagrams and tables for editing, review history and choose an export template in the workspace.

  React Markdown 复用阅读样式与组件、批注会话和文件操作。可在工作区编辑内嵌图形及表格、查看历史记录并选择导出模板。

## 0.4.0

### Patch Changes

- Editor workspaces use thin borders on persistent toolbars and theme their native scrollbars. Panel close icons line up with the content edge. Classic uses a narrower style field and tighter outline spacing. Block menus align search, shortcuts and commands, keep the full palette visible and place the color confirmation beside Back.

  编辑器的常驻工具栏使用细边框，原生滚动条跟随主题，侧栏关闭图标与内容边缘对齐。Classic 收窄段落样式框并缩小大纲标题间距。块菜单对齐搜索、快捷操作和命令图标，色板完整展开，精确选色的确认操作移到返回按钮同一行。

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

- Comment card buttons explain themselves with tooltips, and `QuireCommentAction` provides the same button for host actions.

  评论卡片上的按钮现在用 Tooltip 说明用途，`QuireCommentAction` 为应用自己的按钮提供相同的样式和提示。

- Hosts can add their own buttons to comment cards with the `actions` option of `mdComments`, and `QuireCommentThread` gains an `actions` slot in its header.

  应用可以通过 `mdComments` 的 `actions` 选项在评论卡片上添加自己的按钮，`QuireCommentThread` 的卡片头部也新增了 `actions` 插槽。

- The comment list opens in the rail column when the document layout has room for it, so it no longer covers the page; the side drawer used elsewhere no longer dims the page either.

  评论列表在文档布局放得下时直接在右侧评论栏打开，不再遮挡页面；其他情况使用的侧边抽屉也不再让整页变暗。

- The editor instance gains `setCommentRailVisible()` to hide and show the comment rail, so readers can give the document the full width.

  编辑器实例新增 `setCommentRailVisible()`，可以收起和展开右侧评论栏，让正文使用完整宽度。

- `mdComments` accepts `sideMinWidth`, so hosts with a narrower editor area can keep comments in the side rail.

  `mdComments` 新增 `sideMinWidth`，编辑区较窄的宿主也能把评论显示在右侧。

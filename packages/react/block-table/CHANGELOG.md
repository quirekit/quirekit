# @quirekit/block-table-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Block tables share menu state and positioning. Narrow screens keep cell colors, header toggles and additional actions within reach.

  块表格共用菜单状态和定位逻辑，窄屏下可以操作单元格底色、表头开关和更多选项。

- React block tables now share Vue’s whole-table menu, keyboard navigation, insertion previews, row and column reordering, and edge resize handles. Both adapters use one table command catalog and toolbar context. Style and fill pickers remain available from the contextual toolbar.

  React 块表格现与 Vue 共用整表菜单、键盘导航、插入预览、行列拖动排序和边界缩放手柄。两端使用同一份表格命令清单和工具栏上下文，表格样式和单元格底色仍从上下文工具栏打开。

- Embedded whiteboards use shared preview actions and load the drawing editor on demand. On small screens the table toolbar follows the selected row so the following block stays accessible.

  内嵌白板共用预览操作，按需加载绘图编辑器。小屏幕下表格工具栏跟随选中行，避免遮挡下一个内容块。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- Use the same text diagram controller, source editor and styles in Vue and React. Share Word file filters, block formatting and insertion commands, table actions, whiteboard file handling, and spreadsheet structure and view controls. React also uses the product icons for slide actions and OFD formatting. Import `@quirekit/text-diagram-editor-react/styles.css` when embedding the diagram editor.

  Vue 和 React 复用同一套文本绘图控制器、源码编辑器和样式。两端共享 Word 文件筛选、块格式和插入命令、块表格操作、白板文件处理、电子表格行列与视图工具。React 的演示文稿操作与 OFD 格式工具也使用统一图标。嵌入 React 文本绘图时请引入 `@quirekit/text-diagram-editor-react/styles.css`。

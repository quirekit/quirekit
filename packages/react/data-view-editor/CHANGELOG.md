# @quirekit/data-view-editor-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- React block documents can edit embedded diagrams and data views, work with a document assistant, and use the formatting controls on phones. Both frameworks share the underlying diagram actions, record operations and selection rules.

  React 块文档支持直接编辑内嵌图形与多维表格、使用文档助手和手机排版工具。两端共用图形命令、记录操作与选区规则。

- The Vue and React data view editors now share localized filter, field and record controls. Switching languages keeps the current records and edits.

  Vue 与 React 多维表格共用筛选、字段和记录操作的中英文文案。切换语言时保留现有记录和编辑内容。

- Keep office menus inside their editor and use the same icon registry in embedded workspaces and dialogs. Flowchart alignment now closes when the selection or document changes, so a pending command cannot move different shapes.

  办公菜单挂载到各自编辑器内，嵌入工作区和弹窗使用相同的图标库。流程图选区或文档变化时关闭对齐面板，防止误改其他图形。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Embedded data views use the host language and the same compact dialog layout in Vue and React. In a text diagram, Escape closes source search without discarding the draft. Closing or replacing a React graphic editor releases its document selection once.

  嵌入的多维表格沿用宿主语言，Vue 与 React 共用窄屏弹窗布局。编辑文本绘图时，按 Esc 可关闭源码搜索并保留草稿。关闭或切换 React 图形编辑器时，原文档选区只释放一次。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

# @quirekit/text-diagram-editor-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- React block documents can edit embedded diagrams and data views, work with a document assistant, and use the formatting controls on phones. Both frameworks share the underlying diagram actions, record operations and selection rules.

  React 块文档支持直接编辑内嵌图形与多维表格、使用文档助手和手机排版工具。两端共用图形命令、记录操作与选区规则。

- Text diagrams notify the host of source changes in both frameworks. Closing the React dialog releases the editing request once.

  文本绘图在两个框架中都会通知宿主源码变化。关闭 React 对话框时只释放一次编辑请求。

- Keep office menus inside their editor and use the same icon registry in embedded workspaces and dialogs. Flowchart alignment now closes when the selection or document changes, so a pending command cannot move different shapes.

  办公菜单挂载到各自编辑器内，嵌入工作区和弹窗使用相同的图标库。流程图选区或文档变化时关闭对齐面板，防止误改其他图形。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Embedded data views use the host language and the same compact dialog layout in Vue and React. In a text diagram, Escape closes source search without discarding the draft. Closing or replacing a React graphic editor releases its document selection once.

  嵌入的多维表格沿用宿主语言，Vue 与 React 共用窄屏弹窗布局。编辑文本绘图时，按 Esc 可关闭源码搜索并保留草稿。关闭或切换 React 图形编辑器时，原文档选区只释放一次。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- Use the same text diagram controller, source editor and styles in Vue and React. Share Word file filters, block formatting and insertion commands, table actions, whiteboard file handling, and spreadsheet structure and view controls. React also uses the product icons for slide actions and OFD formatting. Import `@quirekit/text-diagram-editor-react/styles.css` when embedding the diagram editor.

  Vue 和 React 复用同一套文本绘图控制器、源码编辑器和样式。两端共享 Word 文件筛选、块格式和插入命令、块表格操作、白板文件处理、电子表格行列与视图工具。React 的演示文稿操作与 OFD 格式工具也使用统一图标。嵌入 React 文本绘图时请引入 `@quirekit/text-diagram-editor-react/styles.css`。

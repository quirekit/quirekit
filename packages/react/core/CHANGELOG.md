# @quirekit/core-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Classic shares its font loading, page layout, zoom and outline tracking between Vue and React. The React workspace keeps the review column aligned with the paper, uses the same touch editing tasks and shows symbol and rule choices from the shared models.

  Classic 在 Vue 和 React 间复用字体加载、页面布局、缩放与大纲跟随逻辑。React 工作区的修订栏跟随纸张定位，手机端复用编辑任务栏，符号和分隔线选项来自同一份数据。

- Use ClassicEditor for an embedded React ribbon or ClassicEditorWorkspace for document naming, local files and zoom. Both support paged Canvas and SVG editing, formatting, insertion and search. Import the Classic React stylesheet alongside UI and Editor UI. DOCX actions are available when a host supplies a converter. Vue and React share text command definitions and search rules.

  React 嵌入版 ClassicEditor 和带文档标题、本地文件菜单与缩放的 ClassicEditorWorkspace 共用分页编辑、文字格式、插入和查找替换功能。除 UI 和 Editor UI 样式外还需引入 Classic React 的样式。宿主提供转换器后可使用 DOCX 文件操作。Vue 与 React 共用文字命令定义和查找规则。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Use the same paragraph controls, tab stops and preview in Classic for both frameworks. React consumers can load the shared editor services without installing Vue, and subscribed controls now clear a disposed document. Vue hosts using the Vue entry points should provide Vue as a peer dependency.

  Classic 两端共用段落控件、制表位和预览。React 应用可以在未安装 Vue 的情况下加载共享编辑服务，销毁文档后订阅控件会清空旧内容。使用 Vue 入口的宿主请提供 Vue 对等依赖。

- Use the shared editor controls in React for object selection, table gestures, search, file menus, page settings, signature and seal appearances, and font management. Classic now shares its icon catalog across frameworks. Import `@quirekit/editor-ui-react/styles.css` after the base UI stylesheet for editor controls.

  React 新增对象选框、表格手势、查找、文件菜单、页面设置、签名与印章图样和字体管理等编辑器控件。Classic 在两个框架中共用图标目录。使用编辑器控件时，请在基础组件样式之后引入 `@quirekit/editor-ui-react/styles.css`。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- Use the same file detection for Word imports in Vue and React, including legacy DOC files with a DOCX extension when a conversion worker is supplied. React workspaces gain shared toolbar commands and plugin contributions, a Classic outline and document status, and additional spreadsheet, presentation, PDF, OFD, Markdown and diagram controls.

  Vue 和 React 共用 Word 文件识别逻辑，接入转换 Worker 后也能打开误用 DOCX 后缀的旧版 DOC。React 工作区支持共享工具栏命令和插件扩展，补充了 Classic 大纲与文档状态，以及表格、演示、PDF、OFD、Markdown 和图形编辑工具。

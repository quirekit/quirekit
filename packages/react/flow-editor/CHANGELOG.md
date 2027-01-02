# @quirekit/flow-editor-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Turn a whiteboard sketch into an editable QuireKit flowchart. Check shapes and branch labels against the original strokes, correct connections, and save a separate source file. Open the file in the Vue or React flow editor and compare your edits with the sketch.

  白板可将手绘草图转成可编辑的 QuireKit 流程图。对照原迹核对形状和分支文字，修正连线后另存为源文件。Vue 和 React 流程图编辑器均可打开该文件，修改后可回到白板对照。

## 0.5.0

### Patch Changes

- React block documents can edit embedded diagrams and data views, work with a document assistant, and use the formatting controls on phones. Both frameworks share the underlying diagram actions, record operations and selection rules.

  React 块文档支持直接编辑内嵌图形与多维表格、使用文档助手和手机排版工具。两端共用图形命令、记录操作与选区规则。

- Keep office menus inside their editor and use the same icon registry in embedded workspaces and dialogs. Flowchart alignment now closes when the selection or document changes, so a pending command cannot move different shapes.

  办公菜单挂载到各自编辑器内，嵌入工作区和弹窗使用相同的图标库。流程图选区或文档变化时关闭对齐面板，防止误改其他图形。

- Classic now uses the same default extensions in Vue and React, including links. An instance can replace a built-in extension by name. Markdown applies the same defaults and plugin order in both hosts. Block, flowchart and mind map integrations can use the same session factories as the built-in editors. Existing imports continue to work.

  Vue 和 React 的 Classic 现在使用同一套默认扩展，包含链接。每个实例都可以按名称替换内置扩展。Markdown 在两端采用相同的默认值和插件顺序。接入块编辑器、流程图和思维导图时，可以直接复用成品编辑器的创建函数。原有导入路径继续可用。

- Keep entity fields attached to the correct row during reordering. Entity and UML class forms now share validation, preserve native composition, and commit a single undoable update to the opening node.

  流程图实体字段调序后保留对应的编辑行。实体和 UML 类成员表单共用校验，输入法组词期间不会提交，确认后对原节点的修改可一次撤销。

- Keep the shape library's expanded groups when searching, show diagram search and the minimap together without covering results, and let keyboard users activate the selected result even when using an input method. Palette drags now accept both native and framework pointer events without a separate listener per shape.

  流程图搜索后保留图形库原有的分组展开状态，查找面板和缩略图可同时显示且不会遮住结果。键盘可单独定位选定结果，输入法确认候选词时也不会触发定位。图形拖放可直接接收原生事件和框架事件，无需逐个按钮另绑监听器。

- Flowcharts share export settings, previews, playback steps and permissions for node and edge effects. React keeps in-progress playback edits when a panel reopens. More space is available for editing steps on phones.

  流程图两端共用导出配置、预览、演示步骤，以及节点和连线动效的适用规则。React 重开面板时保留演示草稿，手机上可用更大的区域编辑步骤。

- Keep caption text selected across formatting and link changes in flowcharts. Both editors use the same toggle group, validate links, and prevent stale drafts from changing a different node.

  流程图局部文字格式和链接编辑后保留选区。两端使用相同的样式按钮和链接校验，保存前会确认编辑目标仍是原节点。

- Keep diagram drafts editable after a save conflict in Vue and React. Mind maps restore the selected topics or annotation, including multiple visible topics through the optional selectTopics method. Both adapters use the same preview upload and revision checks for mind maps, flowcharts and whiteboards.

  Vue 和 React 嵌入式图形保存发生冲突时，草稿仍可继续编辑。思维导图会恢复选中的主题或标注，宿主也可通过可选的 selectTopics 方法同时选中多个可见主题。两套框架在思维导图、流程图和白板上共用预览上传和版本校验。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- Vue and React now apply the same editing rules for read-only search, comments, authorization, document fields, page orientation, diagram playback and Markdown insertion. OFD indent controls work in React. Both hosts share guards for PDF text movement, slide history and transitions, worksheet visibility, pivot fields and print settings. Existing imports and plugin entry points remain available.

  Vue 和 React 统一了只读查找、评论、授权、文档域、页面方向、流程图播放和 Markdown 插入规则。修复 React 版 OFD 缩进按钮不生效的问题。两端共用 PDF 文字移动、幻灯片历史与切换、工作表可见性、透视表字段和打印设置的操作条件。保留原有导入路径与插件入口。

- Use the same file detection for Word imports in Vue and React, including legacy DOC files with a DOCX extension when a conversion worker is supplied. React workspaces gain shared toolbar commands and plugin contributions, a Classic outline and document status, and additional spreadsheet, presentation, PDF, OFD, Markdown and diagram controls.

  Vue 和 React 共用 Word 文件识别逻辑，接入转换 Worker 后也能打开误用 DOCX 后缀的旧版 DOC。React 工作区支持共享工具栏命令和插件扩展，补充了 Classic 大纲与文档状态，以及表格、演示、PDF、OFD、Markdown 和图形编辑工具。

- Share flowchart image drafts and guard replacements against stale selections in Vue and React. React can apply the current crop directly and presents diagram errors in the active workspace.

  流程图的 Vue 与 React 版本共用图片草稿，选区变化后不会误替换其他图片。React 可在裁剪中直接应用当前区域，流程图和思维导图的错误提示显示在对应工作区内。

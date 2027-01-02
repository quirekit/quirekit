# @quirekit/mind-editor-react

## 0.5.4

### Patch Changes

- Mind map labels can be coloured. Click the dot on a label to choose red, orange, yellow, green, blue or purple, or any other colour with the colour picker; every topic with the same label changes together, and the default stays grey. Label text turns dark on light colours. Maps with coloured labels are saved as document version 10, which earlier releases cannot open. TagsInput gains an `itemStart` slot (`renderItemStart` in React) for content before the tag text.

  思维导图的标签可以设置颜色。点标签上的圆点，选红、橙、黄、绿、蓝、紫，或用取色器选任意颜色，全图相同的标签一起变色，默认仍是灰色。选浅色时标签文字自动变深。设过标签颜色的导图保存为文档版本 10，旧版本无法打开。TagsInput 新增 `itemStart` 插槽（React 为 `renderItemStart`），用来在标签文字前放内容。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Double-click a topic to place the caret, or press Escape to cancel a rename or a newly created topic without losing redo history. Chinese slash-key input folds a selected branch and stays literal while editing. The selection toolbar avoids nearby titles and the two quick-add buttons have distinct styles.

  双击主题可在点击处输入，按 Esc 可取消改名或刚创建的主题，并保留原有重做记录。选中分支时，中文输入法下的斜杠键也能折叠分支，编辑文字时仍可输入标点。选区工具栏会避开附近的标题，新增子主题和同级主题的按钮也有了不同的样式。

- Whiteboard notes, linked text and page or selection exports now use editable QMind files by default for mind maps. The web mind map editor opens and saves the same .qmind files as the native editor. Older JSON copies still work for comparisons. Choose XMind explicitly to export an exchange copy.

  白板笔记、全板关联文字、整页和选区导出思维导图时默认使用 QMind。网页导图编辑器可以打开并保存与原生编辑器互通的 .qmind 文件。旧版 JSON 副本仍能对照更新，选择 XMind 后才会导出交换副本。

## 0.5.0

### Patch Changes

- React block documents can edit embedded diagrams and data views, work with a document assistant, and use the formatting controls on phones. Both frameworks share the underlying diagram actions, record operations and selection rules.

  React 块文档支持直接编辑内嵌图形与多维表格、使用文档助手和手机排版工具。两端共用图形命令、记录操作与选区规则。

- Keep office menus inside their editor and use the same icon registry in embedded workspaces and dialogs. Flowchart alignment now closes when the selection or document changes, so a pending command cannot move different shapes.

  办公菜单挂载到各自编辑器内，嵌入工作区和弹窗使用相同的图标库。流程图选区或文档变化时关闭对齐面板，防止误改其他图形。

- Classic now uses the same default extensions in Vue and React, including links. An instance can replace a built-in extension by name. Markdown applies the same defaults and plugin order in both hosts. Block, flowchart and mind map integrations can use the same session factories as the built-in editors. Existing imports continue to work.

  Vue 和 React 的 Classic 现在使用同一套默认扩展，包含链接。每个实例都可以按名称替换内置扩展。Markdown 在两端采用相同的默认值和插件顺序。接入块编辑器、流程图和思维导图时，可以直接复用成品编辑器的创建函数。原有导入路径继续可用。

- Keep diagram drafts editable after a save conflict in Vue and React. Mind maps restore the selected topics or annotation, including multiple visible topics through the optional selectTopics method. Both adapters use the same preview upload and revision checks for mind maps, flowcharts and whiteboards.

  Vue 和 React 嵌入式图形保存发生冲突时，草稿仍可继续编辑。思维导图会恢复选中的主题或标注，宿主也可通过可选的 selectTopics 方法同时选中多个可见主题。两套框架在思维导图、流程图和白板上共用预览上传和版本校验。

- Register toolbar plugins with the same command contract in Vue and React mind maps, flowcharts and whiteboards. Embedded diagrams can keep their commands when the title is hidden, and whiteboard file actions follow one layout policy on desktop and phones.

  思维导图、流程图和白板在 Vue 与 React 中使用同一套工具栏插件接口。嵌入图形时隐藏标题仍可使用工具，白板的文件操作在桌面和手机共用布局规则。

- Open links and topic notes from the same mind map marks in Vue and React. Revisit a topic field without losing other edits, retry rejected image uploads, and restore the panel that owns a recovered draft.

  Vue 和 React 思维导图可通过相同的图标打开链接和主题备注。切换字段时保留其他编辑，图片被拒绝后可重新选择，恢复草稿时打开对应的内容或标注面板。

- Add find and replace to the mind map editor. Ctrl/⌘+F opens a floating bar over the canvas that searches topic text by default, with checkboxes for labels, notes, links, relationship text and summary or boundary titles, match case, whole word and the selected branch. Enter and Shift+Enter step through matches, which open folded branches only while the bar is open and never mark the map changed; replace all is one undo step and reports skipped values. The outline search uses the same matching, and the shared search panel accepts extra product options.

  为思维导图编辑器加入查找替换。Ctrl/⌘+F 在画布右上角打开浮动查找栏，默认只查主题文字，可勾选标签、备注、链接、关联线文字和概要与外框标题，支持区分大小写、全字匹配和仅在选中分支。Enter 与 Shift+Enter 在匹配间跳转，折叠分支只在查找栏打开期间临时展开，不会把导图标为已修改；全部替换是一步撤销，并说明跳过的内容。大纲搜索使用同一套匹配规则，公共查找面板支持产品自带的额外选项。

- Mind map templates now share search, category filters, lazy previews and a separate confirmation view. Both editors import single canvases directly, let you choose from multi-canvas files, and show conversion details without blocking undo. On small screens the preview leaves room for the replacement warning and action.

  思维导图模板共用搜索、分类筛选、按需预览和确认视图。两个编辑器都会直接导入单画布，多画布文件由用户选择，并可查看转换详情和撤销。小屏预览会为替换提示和确认按钮留出空间。

- Keep focus in Find after opening it from the overflow menu, clear stale matches when switching maps and use the same search field order in Vue and React.

  从更多菜单打开查找时保留输入焦点，切换思维导图时清空旧匹配，Vue 和 React 共用查找范围的字段顺序。

- Reach topic formatting even on short screens. The Style command now dismisses More, all theme and property fields scroll together, and marker tools focus the current choice. Both editors share localized color, read-only, and multi-topic feedback.

  思维导图的样式入口会收起“更多”，主题与属性一起滚动，矮屏上也能操作下方控件。标记面板打开时定位到当前选择，两端统一颜色、只读及多选提示。

- Mind map menus open from the bottom on narrow screens. Toolbars in both frameworks now account for fractional button widths when reserving space for more actions.

  思维导图菜单在窄屏下从底部弹出。两端工具栏在预留更多操作的位置时，都计入按钮宽度的小数部分。

- Mind map outlines now support the same inline renaming, keyboard commands, context actions and paged search across Vue and React. The floating selection toolbar no longer covers the first row on phones. Minimap drag and keyboard navigation share one viewport calculation.

  Vue 与 React 思维导图大纲现已统一行内改名、键盘命令、右键操作及搜索结果分页。手机端的浮动工具栏不再遮住大纲首行，缩略图拖动与键盘操作也共用同一套视口计算。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- Use the same file detection for Word imports in Vue and React, including legacy DOC files with a DOCX extension when a conversion worker is supplied. React workspaces gain shared toolbar commands and plugin contributions, a Classic outline and document status, and additional spreadsheet, presentation, PDF, OFD, Markdown and diagram controls.

  Vue 和 React 共用 Word 文件识别逻辑，接入转换 Worker 后也能打开误用 DOCX 后缀的旧版 DOC。React 工作区支持共享工具栏命令和插件扩展，补充了 Classic 大纲与文档状态，以及表格、演示、PDF、OFD、Markdown 和图形编辑工具。

- Share flowchart image drafts and guard replacements against stale selections in Vue and React. React can apply the current crop directly and presents diagram errors in the active workspace.

  流程图的 Vue 与 React 版本共用图片草稿，选区变化后不会误替换其他图片。React 可在裁剪中直接应用当前区域，流程图和思维导图的错误提示显示在对应工作区内。

# @quirekit/flow-editor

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

- Register toolbar plugins with the same command contract in Vue and React mind maps, flowcharts and whiteboards. Embedded diagrams can keep their commands when the title is hidden, and whiteboard file actions follow one layout policy on desktop and phones.

  思维导图、流程图和白板在 Vue 与 React 中使用同一套工具栏插件接口。嵌入图形时隐藏标题仍可使用工具，白板的文件操作在桌面和手机共用布局规则。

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

- Bottom sheets on phones say what leaving does: Done when changes already apply, Cancel when nothing has been written yet. Apply now sits beside Cancel at the bottom of the sheet. Toolbar entries can declare `dismissal`, and custom panels place their own confirming buttons with `QuireToolbarSheetActions`. `externalCancel` on the React document grid panel is removed.

  手机底部面板的按钮说明离开后会怎样：改动点了就生效时显示“完成”，还没有写入时显示“取消”；“应用”与“取消”并排放在面板底部。工具栏条目可用 `dismissal` 声明，自定义面板用 `QuireToolbarSheetActions` 放置确认按钮。React 文档网格面板的 `externalCancel` 已移除。

## 0.4.0

### Patch Changes

- Find import and export under File across editors. Format icons, extensions and scope notes make it easier to choose the right output. Narrow workspaces can navigate one menu at a time. Block asks before replacing content, Sheets also exposes data import and print settings under File, and slide tabs no longer cover file actions. Markdown keeps the search when returning to the mobile Insert menu. Common editing and embedded workspace controls use consistent icons.

  各编辑器统一从“文件”进入导入和导出。格式图标、扩展名和范围说明帮助区分输出内容，窄屏可逐层选择和返回。Block 在替换正文前确认，表格可从文件菜单导入数据和打开打印设置，演示文稿的任务页签不再遮挡文件入口。Markdown 手机端返回“插入”菜单时保留搜索词。常用编辑操作与嵌入工作区同步对齐图标。

- Floating selection toolbars now have a thin theme border, keeping them visible against light pages. Shared controls handle paging, copy feedback, keyboard navigation, color swatches and empty states across editors. Flowchart properties stay open for consecutive edits, and diagram galleries support keyboard selection and preview.

  选区浮动工具栏增加随主题变化的细边框，在浅色纸面上也能看清边界。各编辑器统一使用公共分页、复制反馈、键盘导航、色板和空状态控件。流程图属性面板支持连续修改，流程图与思维导图模板库支持键盘选择和预览。

- Editor toolbars, context menus and embedded workspaces now use consistent names and icons for common actions. Touch menus keep file details and explain unavailable actions. Markdown supports arrow-key navigation through the style selector, Classic keeps the return action available in narrow review previews, and cutting selected OFD text removes the selection and supports undo.

  编辑器的工具栏、右键菜单和嵌入工作区统一了常用操作的名称与图标。触控菜单保留文件信息并说明不可用原因。Markdown 可用方向键在文字样式与相邻按钮间移动，Classic 窄屏只读预览可直接返回审阅，OFD 剪切正文选区后会移除原文并支持撤销。

- Editor workspaces use thin borders on persistent toolbars and theme their native scrollbars. Panel close icons line up with the content edge. Classic uses a narrower style field and tighter outline spacing. Block menus align search, shortcuts and commands, keep the full palette visible and place the color confirmation beside Back.

  编辑器的常驻工具栏使用细边框，原生滚动条跟随主题，侧栏关闭图标与内容边缘对齐。Classic 收窄段落样式框并缩小大纲标题间距。块菜单对齐搜索、快捷操作和命令图标，色板完整展开，精确选色的确认操作移到返回按钮同一行。

- On phones, mind maps, flowcharts, whiteboards, data views and text diagrams open in full-screen workspaces with persistent save controls. The spreadsheet function library and column options open from the bottom and let you return without losing the current search or selection. Narrow editors keep more room for the document, slide or drawing. This update also improves color-picker focus, custom table sizes, keyboard navigation for custom slide shows and English drawing controls.

  手机上的思维导图、流程图、白板、多维表格和文本绘图改为全屏编辑，保存或应用按钮保持可见。表格函数库和列选项从底部打开，返回时保留搜索内容或原选区。窄屏下为正文、幻灯片和画布留出更多空间，同时改进选色后回焦、自定义插表、放映列表键盘操作和英文绘图控件。

- Classic now applies a table fill once when you finish picking a color. File language menus, password prompts, history filters and page settings share controls across editors. The OFD file menu stays open after editing text. The flowchart template picker groups categories in a dropdown, and outline and slide effects now show the current choice in a shared list or gallery.

  Classic 表格拖动选色时只在松手后写入一次。各编辑器共用语言菜单、打开密码弹窗、历史记录筛选和页面设置控件。OFD 编辑文字后打开文件菜单，焦点会留在菜单内。流程图模板分类收进下拉框，轮廓和演示稿效果通过列表或预设图库标明当前选项。

## 0.3.3

## 0.3.2

## 0.3.1

### Patch Changes

- Insert and edit worksheet flowcharts with the shared Flow Editor. Each save publishes a single collaborative change, and XLSX stores an ordinary PNG alongside the source QuireKit reopens for editing.

  工作表支持用共享流程图编辑器插入、修改流程图。每次保存作为一笔协作修改提交，XLSX 同时保存可通用显示的 PNG 和 QuireKit 可重新编辑的图源。

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- Dialogs gain a `max` size that fills the viewport and leaves a 32px margin on every side. Mind maps, whiteboards, flowcharts, data views and text diagrams opened from a document now use it, so their editors take the whole dialog.

  对话框新增 `max` 尺寸：占满视口，四周各留 32px。从文档中打开的思维导图、白板、流程图、多维表格和文本图表改用它，编辑区占满整个弹窗。

## 0.1.0

### Patch Changes

- Tidy the flowchart canvas and catalogs: the rotate handle moves off the connector path, shapes added by click take the nearest free slot, fitting the canvas lands on a whole 5% zoom step, the sample's loop-back connector no longer wraps around, flowchart symbols lead the shape library with rarer groups folded, and business templates lead the gallery.

  整理流程图画布与目录：旋转手柄移出连线路径；点击添加的图形放到最近的空位；适应画布取整到 5% 的缩放；示例的回路连线不再绕圈；图形库以流程图符号开头、少用分组默认收起；模板库以业务流程开头。

- Make the flowchart editor direct: text and shape settings apply as you change them, new shapes open their text for typing, Enter or Escape finishes text editing, the context, arrange and connector menus show only what applies, the toolbar drops split color buttons and the drawing-style menu (now under File), and shortcuts show the viewer's own modifier key. Disabled menu submenus keep their disclosure mark.

  流程图编辑器改为直接编辑：文字与图形设置改动即生效，新建图形直接进入文字输入，Enter 或 Escape 完成文字编辑；右键、排列与连线菜单只显示可用的常用项；工具栏去掉拆分的颜色按钮，绘制风格移入“文件”菜单；快捷键按系统只显示一种修饰键。禁用的子菜单保留展开标记。

- Let the shape library fold into a narrow strip beside the canvas; the choice is remembered in the browser.

  图形库可以收起成画布旁的窄条，收起状态记在浏览器里。

- Trim the flowchart file menu to six entries: templates (including the blank diagram), the shape library with saving inside it, drawing style, presentation, one export submenu, and page setup.

  流程图文件菜单精简为六项：使用模板（含空白图）、图形库（在窗口内保存）、绘制风格、演示、导出子菜单、页面与打印。

- Open the flowchart file menu from a leading ☰ button, where file, template and export actions are usually found.

  流程图的文件菜单改为工具栏最左侧的 ☰ 按钮，与常见的文件、模板与导出入口位置一致。

- "New blank diagram" uses a plain file icon instead of a file with a plus.

  “新建空白图”改用纯文件图标，不再在文件图标上叠加号。

- Make the flowchart editor quieter and keep connecting: hosts can hide the title header with `header: false`, the status text and standing hints are gone, the shortcuts button joins the view controls, and a connector dragged from a shape onto empty canvas now creates a connected shape of the same kind, undone in one step.

  流程图编辑器去掉多余文字、连线更顺手：宿主可用 `header: false` 隐藏标题栏，去掉状态文字与常驻提示，快捷键按钮并入右下角视图控制；从图形拖出的连线放到空白处会在落点生成同类图形并连上，一步即可撤销。

- Lay out the flowchart toolbar like the other QuireKit editors: history first, a text-labelled insert entry, icon-only settings with split color buttons, and the file menu as the trailing icon. The drawing-style menu marks the current style, which the editor state now reports, and the template gallery shows larger cards with descriptions; double-click a card to use it.

  流程图工具栏与其他 QuireKit 编辑器一致：撤销重做在前，只有“插入”带文字，其余为图标按钮，颜色恢复拆分按钮，文件菜单作为末尾图标。绘制风格菜单标出当前风格（编辑器状态新增该项）；模板库改为大卡片并显示说明，双击卡片直接使用。

- The mind map toolbar now opens templates, import, export and print from a leading ☰ file menu, keeps text only on "Add child", and shows the other tools as icons. New child and sibling topics open in text editing right away, the header can be hidden with `header: false`, and shortcuts show platform keys through the shared `formatQuireKitShortcut`.

  思维导图工具栏把模板、导入、导出和打印收进最左侧的 ☰ 文件菜单，只有“子主题”保留文字，其余按钮改为图标。新建子主题和同级主题后直接进入文字编辑；可用 `header: false` 隐藏标题栏；快捷键经共用的 `formatQuireKitShortcut` 按平台显示。

## 0.0.3

## 0.0.2

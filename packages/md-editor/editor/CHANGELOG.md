# @quirekit/md-editor

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Versions now record everyone who changed the document since the version before (`contributors`), and version lists name them. `RoomVersions` fills this in by itself; a version store of your own has to keep the field. Comparing a Classic version with the current document also lists differences in formatting, tables, images and the page, which used to be reported as no difference.

  历史版本会记录自上一版本以来修改过文档的所有人（`contributors`），版本列表随之显示他们的名字。`RoomVersions` 会自动填写；自己实现的版本存储需要保存这个字段。Classic 的版本与当前文档对比时，还会列出格式、表格、图片与页面的差别，以前这些会显示为没有差别。

## 0.5.0

### Patch Changes

- Classic now uses the same default extensions in Vue and React, including links. An instance can replace a built-in extension by name. Markdown applies the same defaults and plugin order in both hosts. Block, flowchart and mind map integrations can use the same session factories as the built-in editors. Existing imports continue to work.

  Vue 和 React 的 Classic 现在使用同一套默认扩展，包含链接。每个实例都可以按名称替换内置扩展。Markdown 在两端采用相同的默认值和插件顺序。接入块编辑器、流程图和思维导图时，可以直接复用成品编辑器的创建函数。原有导入路径继续可用。

- Embedded data views use the host language and the same compact dialog layout in Vue and React. In a text diagram, Escape closes source search without discarding the draft. Closing or replacing a React graphic editor releases its document selection once.

  嵌入的多维表格沿用宿主语言，Vue 与 React 共用窄屏弹窗布局。编辑文本绘图时，按 Esc 可关闭源码搜索并保留草稿。关闭或切换 React 图形编辑器时，原文档选区只释放一次。

- Use the Markdown assistant in React with the same document actions and provider settings as Vue. The React and framework-neutral entry points load independently of Vue.

  Markdown 助手提供独立的 React 入口，与 Vue 共用文档操作和服务设置。React 入口和无框架入口均可独立于 Vue 加载。

- Vue and React Markdown now build the file menu from the same toolbar entry. View shortcuts apply only to the document that owns the keyboard event. Opening file dialogs or working in a nested editor no longer switches the underlying view.

  Vue 和 React 的 Markdown 编辑器共用文件菜单配置。切换视图的快捷键只作用于当前文档，在文件弹窗或嵌套编辑器里操作时不会切换底层文档的视图。

- Markdown file import and export now use shared conversion, review and error handling. The preview fits small screens, and Escape dismisses the floating selection toolbar while a button has focus.

  Markdown 文件导入和导出共用转换、预览与错误处理逻辑。小屏可完整查看预览，焦点在选区工具栏按钮上时也能按 Esc 收起。

- The Markdown editors share the floating selection toolbar, placement and command definitions. React supports both fixed plus floating and floating-only toolbars, including host actions.

  Markdown 编辑器共用选区浮动工具栏的位置计算和命令定义。React 支持固定与浮动并用或仅浮动两种模式，并保留宿主自定义操作。

- Use slash commands, the empty-line insert menu, contact mentions and document links in the React Markdown editor. Both integrations use the same trigger rules, insertion transactions and caret positioning.

  React Markdown 编辑器支持斜杠命令、空行插入菜单、提及联系人和链接文档。两端共用触发规则、插入事务和光标定位。

- Insert content beside a code block as soon as a Markdown file opens, choose dates, emoji or mentions from the insertion menu, and edit image descriptions on desktop and mobile.

  打开 Markdown 文件后可立即在代码块前后插入内容，从插入菜单选择日期、表情或提及，并在桌面和手机上编辑图片描述。

- Markdown now uses one block menu and insertion model across Vue and React. Change formats, insert a formula beside the current block or browse and insert content on a phone with the same undo behavior.

  Markdown 在 Vue 和 React 中共用块菜单和插入模型。切换格式、在相邻位置插入公式或在手机上浏览并插入内容时，两端的撤销行为保持一致。

- Share Markdown link actions, destinations and preview behavior across editing and reading, including the compact layout.

  Markdown 编辑和阅读视图共用链接操作、目标选择和预览行为，同时支持窄屏布局。

- React and Vue Markdown editors share mobile selection actions, clipboard handling and a manual paste fallback. Hosts can add commands for the selected source range.

  React 和 Vue Markdown 编辑器共用手机选区菜单、剪贴板操作和手动粘贴。宿主可以为选中的源码范围添加命令。

- Markdown object selection, preview, editing and clipboard commands now share one controller and toolbar layout, including on narrow touch screens.

  Markdown 的对象选择、预览、编辑和剪贴板操作共用控制器与工具栏布局，支持窄屏触控。

- React tree views now forward pointer presses to the tree root. Both Markdown outlines preserve the editor's focus when pressing a heading with the mouse, while leaving touch gestures, secondary clicks and clicks on the surrounding scroll area to the browser.

  React 树组件支持在树根节点接收指针按下事件。两端 Markdown 大纲现在都在鼠标按下标题时保留编辑器焦点，触摸手势、右键和外围滚动区域的点击仍由浏览器处理。

- Markdown outline placement, branch expansion and navigation now use the same rules in Vue and React, including right-side outlines and the narrow-window popover.

  Vue 和 React 的 Markdown 大纲共用布局、分支展开和跳转规则，支持右侧大纲和窄窗口弹出模式。

- Markdown readers now preserve code folding during edits and reset it when another document opens. The React reader keeps host permissions independent of the reading view and skips selection-only projections. React integrations can use the same snapshot and code-body helpers as Vue.

  Markdown 阅读视图会在编辑时保留代码块的折叠状态，打开另一份文档时恢复默认状态。React 阅读视图保留宿主设置的编辑权限，单独移动选区时跳过正文重绘。React 接入方也能使用与 Vue 相同的快照比较和代码正文提取方法。

- Vue and React readers now use the same rich prose components and localized code controls. Custom code renderers and safe HTML children stay inside collapsible source blocks, and streamed formulas and diagrams update their existing previews in place.

  Vue 和 React 阅读视图统一使用富文本组件和本地化代码控件。可折叠的代码块会保留自定义代码渲染和净化后的 HTML 子节点。流式更新公式和图形时会复用当前预览。

- Vue and React now share activity filters, grouped changes, inline comparisons and live updates. Markdown can locate a change in the current document and explain when the original text moved or was deleted. A viewer change discards pending pages and unsubscribes from unrestricted events.

  Vue 和 React 现已共用活动筛选、分组、行内对比与实时更新逻辑。Markdown 可在当前文档中定位改动，并在原文移动或删除时提供说明。切换查看者时会丢弃旧分页结果，并取消订阅未经筛选的事件。

- Markdown code blocks now use the editor's configured language names, labels and aliases for highlighting, language selection and Enter. Both frameworks preserve existing fence spellings and load parsers only when needed.

  Markdown 代码块的高亮、语言选择和回车补全现在共用编辑器配置的语言名称、标签和别名。Vue 和 React 都保留已有围栏的拼写，按需加载解析器。

- The React Markdown editor now shares the Vue document property controls, including typed YAML edits, collapsed lists, source-only values, localized errors and focus recovery. Both adapters submit changes against the original header revision.

  React Markdown 编辑器与 Vue 现已共用文档属性的编辑规则，支持按类型编辑 YAML、折叠列表和查看复杂字段的源码。两端使用相同的中英文错误提示与焦点恢复规则，保存时均校验打开表单时的文档版本。

- Markdown now keeps the original source available if startup fails, distinguishes toolbar notices from editor failures, and closes obsolete import and insertion dialogs on document replacement. Switching a view from a host control also returns focus to the document.

  Markdown 启动失败时可展开并复制原文，工具栏提示和编辑器错误分开显示。替换文档会关闭旧的导入和插入弹窗。从宿主切换视图后，焦点回到文档。

- Markdown tables in the editor show a full grid again, with a shaded header row and compact cells, so rows stay easy to follow.

  编辑器中的 Markdown 表格恢复完整格线，表头浅色底，单元格回到紧凑内边距，便于逐行阅读。

- Keep the Markdown selection visible during toolbar actions and share the mobile list popover, continuous formatting panel, heading picker and file menu between Vue and React.

  Markdown 使用工具栏时保留选区显示。Vue 与 React 共用移动端列表浮层、连续格式面板、标题选择器和文件菜单。

- Markdown panels retain drafts when switching tools in one document. Replacing the document releases the old panels, and callbacks from hidden or released panels cannot change the current selection, layout or open panel.

  Markdown 在同一文档中切换工具时保留面板草稿。替换文档会释放旧面板，已隐藏或释放的面板无法再改变当前选区、布局或打开的面板。

- Markdown search now handles Enter and Shift+Enter once per keystroke, so React no longer skips the first match. Vue and React use the same find and replace controls, count feedback and shortcut focus rules. MSFE preserves a field explicitly focused by a custom search panel.

  Markdown 查找面板每次按 Enter 或 Shift+Enter 只移动一次，React 不再跳过首个匹配项。Vue 和 React 共用查找替换选项、计数提示和快捷键聚焦规则。MSFE 也会保留自定义查找面板主动设置的焦点。

- Markdown's shortcut dialog now uses the same platform key labels as the toolbar. React shows commands for the installed comment and block menus, and matches the image progress, retry and preview controls in Vue. Images without reserved dimensions leave room for the error message and retry button.

  Markdown 快捷键面板和工具栏现在使用相同的平台按键名称。React 会按已启用的评论和块菜单显示相应快捷键，图片加载、重试和预览控件也与 Vue 一致。未指定宽高的图片在加载失败时会为提示和重试按钮留足空间。

- Markdown version history now uses the same paged list, optional snapshot names, read-only preview, comparison, copy and restore actions in Vue and React. Embedded React documents follow their content height. Restoration rejects mismatched records and keeps edits made while the recovery copy was being saved.

  Vue 和 React 的 Markdown 版本历史现已共用分页列表，支持选填版本名称、只读预览、对比、复制与恢复。React 嵌入的文档按内容撑开高度。恢复时会核对版本归属，并保留写入恢复副本期间新增的编辑。

- Use the same shape previews, color menu focus behavior and model settings in both editors. React Classic now supports reopening, editing and removing phonetic guides and East Asian text layouts, plus table styles, border settings and AutoFit. Markdown version dialogs report busy state consistently.

  两端共用形状预览、颜色菜单焦点处理和模型设置。React Classic 支持回填、编辑及移除拼音指南与中文排版，补齐表格样式、边框设置和自动调整。Markdown 版本对话框同步显示忙碌状态。

- React Markdown uses the shared reading styles and components, comment threads and file actions. Open embedded diagrams and tables for editing, review history and choose an export template in the workspace.

  React Markdown 复用阅读样式与组件、批注会话和文件操作。可在工作区编辑内嵌图形及表格、查看历史记录并选择导出模板。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Use the same Word field forms, paste diagnostics, JSON resources, review labels and PDF comparison in Vue and React. React projects can install these editors without Vue. Vue consumers of the UI entry should provide Vue and Ark UI Vue.

  Vue 和 React 共用 Word 域表单、粘贴诊断、JSON 资源处理、审阅标签和 PDF 对比。React 项目可独立安装编辑器。使用 Vue 组件入口时请提供 Vue 和 Ark UI Vue。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- Vue and React now apply the same editing rules for read-only search, comments, authorization, document fields, page orientation, diagram playback and Markdown insertion. OFD indent controls work in React. Both hosts share guards for PDF text movement, slide history and transitions, worksheet visibility, pivot fields and print settings. Existing imports and plugin entry points remain available.

  Vue 和 React 统一了只读查找、评论、授权、文档域、页面方向、流程图播放和 Markdown 插入规则。修复 React 版 OFD 缩进按钮不生效的问题。两端共用 PDF 文字移动、幻灯片历史与切换、工作表可见性、透视表字段和打印设置的操作条件。保留原有导入路径与插件入口。

- Use the same file detection for Word imports in Vue and React, including legacy DOC files with a DOCX extension when a conversion worker is supplied. React workspaces gain shared toolbar commands and plugin contributions, a Classic outline and document status, and additional spreadsheet, presentation, PDF, OFD, Markdown and diagram controls.

  Vue 和 React 共用 Word 文件识别逻辑，接入转换 Worker 后也能打开误用 DOCX 后缀的旧版 DOC。React 工作区支持共享工具栏命令和插件扩展，补充了 Classic 大纲与文档状态，以及表格、演示、PDF、OFD、Markdown 和图形编辑工具。

- Classic, PDF, OFD and presentation editors keep the complete drawing tools. Block Editor and Markdown applications can pass whiteboardExtensions to enable additional tools for a document. React graphic dialogs accept the same preset.

  Classic、PDF、OFD 和演示文稿编辑器继续提供完整的白板工具。块编辑器和 Markdown 宿主可用 whiteboardExtensions 为当前文档添加插件，React 图形弹窗也支持传入同一套配置。

## 0.4.0

### Patch Changes

- Document assistants now open the latest streaming reasoning block and collapse it when reasoning ends. You can scroll back or collapse the block while it streams and reopen it later. Narrower default sidebars leave more room for the document, and the presentation editor remembers manual resizing separately for each layout.

  文档助手会自动展开最新一段思考，思考结束后收起。生成时可向上回看或手动收起，结束后仍可重新展开。默认侧栏更窄，为文档留出更多空间，演示编辑器会按布局分别保留手动调整的宽度。

- Classic collaboration records now tell deletions (`text.delete`) and formatting (`text.format` with the changed marks, `block.format`) apart from typing. The Classic history panel matches the Markdown one: avatars, member, type and period filters, a switch for joins and versions, inline diffs of each entry, expandable groups, paging, and a version dialog that compares a version with the current text before restoring it. Its `source` now reads paged records with `@quirekit/edit-history` queries, pages versions and adds `readVersion`. The inline, line and unified diffs move from `@quirekit/md-editor` into `@quirekit/edit-history`, which `@quirekit/md-editor` re-exports.

  Classic 协作记录能区分删除（`text.delete`）和格式修改（带改动格式名的 `text.format`、`block.format`），不再都记成编辑。Classic 历史面板与 Markdown 对齐：头像，按成员、类型、时间筛选，进出与版本开关，每条记录的行内改动对比，分组展开，分页加载，版本对话框先与当前文字对比再恢复。`source` 改为按 `@quirekit/edit-history` 查询分页读取记录、分页读取版本，并新增 `readVersion`。行内、按行与统一格式对比从 `@quirekit/md-editor` 移到 `@quirekit/edit-history`，`@quirekit/md-editor` 继续转出。

- Vue and React buttons now support rich content such as thumbnails and multi-line summaries with native keyboard activation and visible focus. Editor controls use shared sizing, theme and label styles. Narrow screens keep document settings and chat actions within reach, and dialogs inherit the active editor’s appearance.

  Vue 和 React 按钮现在可以直接承载缩略图和多行摘要，保留键盘操作和可见焦点。编辑器控件统一使用共享的尺寸、主题和标签样式。窄屏下文档设置和对话操作更容易触达，弹窗跟随当前编辑器的外观。

- Block and Markdown now group file formats under Import and Export. Collapsed outlines open from the document edge, and configured assistants open from the top of the right rail. Block adds an optional assistant that reads selected text and supports reviewed, undoable edits. PDF summaries and selection suggestions live in chat, with proofreading and translation under Review. Classic temporarily stops importing PDFs and keeps both PDF exports and printing.

  Block 和 Markdown 将文件格式放入“导入”和“导出”子菜单。收起目录后可从文档侧边重新展开，已配置的 AI 助手统一从右侧栏顶部打开。Block 新增可选助手，支持读取选文、审批修改和撤销。PDF 的全文摘要与选文建议移入助手，校对和翻译放在“审阅”中。Classic 暂停导入 PDF，保留两种 PDF 导出和打印。

- Find import and export under File across editors. Format icons, extensions and scope notes make it easier to choose the right output. Narrow workspaces can navigate one menu at a time. Block asks before replacing content, Sheets also exposes data import and print settings under File, and slide tabs no longer cover file actions. Markdown keeps the search when returning to the mobile Insert menu. Common editing and embedded workspace controls use consistent icons.

  各编辑器统一从“文件”进入导入和导出。格式图标、扩展名和范围说明帮助区分输出内容，窄屏可逐层选择和返回。Block 在替换正文前确认，表格可从文件菜单导入数据和打开打印设置，演示文稿的任务页签不再遮挡文件入口。Markdown 手机端返回“插入”菜单时保留搜索词。常用编辑操作与嵌入工作区同步对齐图标。

- Floating selection toolbars now have a thin theme border, keeping them visible against light pages. Shared controls handle paging, copy feedback, keyboard navigation, color swatches and empty states across editors. Flowchart properties stay open for consecutive edits, and diagram galleries support keyboard selection and preview.

  选区浮动工具栏增加随主题变化的细边框，在浅色纸面上也能看清边界。各编辑器统一使用公共分页、复制反馈、键盘导航、色板和空状态控件。流程图属性面板支持连续修改，流程图与思维导图模板库支持键盘选择和预览。

- Editor toolbars, context menus and embedded workspaces now use consistent names and icons for common actions. Touch menus keep file details and explain unavailable actions. Markdown supports arrow-key navigation through the style selector, Classic keeps the return action available in narrow review previews, and cutting selected OFD text removes the selection and supports undo.

  编辑器的工具栏、右键菜单和嵌入工作区统一了常用操作的名称与图标。触控菜单保留文件信息并说明不可用原因。Markdown 可用方向键在文字样式与相邻按钮间移动，Classic 窄屏只读预览可直接返回审阅，OFD 剪切正文选区后会移除原文并支持撤销。

- Editor workspaces use thin borders on persistent toolbars and theme their native scrollbars. Panel close icons line up with the content edge. Classic uses a narrower style field and tighter outline spacing. Block menus align search, shortcuts and commands, keep the full palette visible and place the color confirmation beside Back.

  编辑器的常驻工具栏使用细边框，原生滚动条跟随主题，侧栏关闭图标与内容边缘对齐。Classic 收窄段落样式框并缩小大纲标题间距。块菜单对齐搜索、快捷操作和命令图标，色板完整展开，精确选色的确认操作移到返回按钮同一行。

- Editor panels now share bookmark lists, link actions, expandable sections and form controls. Spreadsheet formatting uses the common color picker, and OFD measurements support decimal entry. Vue and React tree items expose a single accessible name for each node.

  编辑器面板统一复用书签列表、链接操作、折叠区和表单控件。表格条件格式使用通用取色器，OFD 尺寸字段支持小数输入。Vue 和 React 的树节点都只向读屏软件提供一次节点名称。

- Block menus and paragraph controls now use the shared plain toolbar background. Classic also uses the shared icon styles for color and no-fill indicators, keeping custom themes consistent with the rest of the editor.

  块菜单与段落控件沿用组件库的透明工具栏背景。Classic 的颜色和无填充图标也统一使用组件库样式，便于自定义主题保持一致。

- Markdown headings may have a tab after `#`, and a table delimiter row may end with spaces, following CommonMark and GitHub.

  Markdown 标题的 `#` 后面可以是制表符，表格分隔行末尾可以有空格，与 CommonMark 和 GitHub 一致。

- `createMdEditor` and `createMdEditorExtensions` now apply `images` and `imageSource`, and `mdPdfExport()` / `mdOfdExport()` accept the same node `extensions` as `mdDocx()`, so custom nodes reach PDF and OFD exports from the editor menu.

  `createMdEditor` 与 `createMdEditorExtensions` 现在会应用 `images` 与 `imageSource`；`mdPdfExport()`、`mdOfdExport()` 可接收与 `mdDocx()` 相同的节点 `extensions`，自定义节点也能从编辑器菜单导出为 PDF 与 OFD。

- The link dialog searches host documents in a dropdown field instead of listing suggestions inside the dialog, so the address and link text stay in view.

  链接对话框改为在下拉框里搜索宿主文档，不再把建议列表平铺在对话框中，地址与显示文字始终可见。

- On phones, mind maps, flowcharts, whiteboards, data views and text diagrams open in full-screen workspaces with persistent save controls. The spreadsheet function library and column options open from the bottom and let you return without losing the current search or selection. Narrow editors keep more room for the document, slide or drawing. This update also improves color-picker focus, custom table sizes, keyboard navigation for custom slide shows and English drawing controls.

  手机上的思维导图、流程图、白板、多维表格和文本绘图改为全屏编辑，保存或应用按钮保持可见。表格函数库和列选项从底部打开，返回时保留搜索内容或原选区。窄屏下为正文、幻灯片和画布留出更多空间，同时改进选色后回焦、自定义插表、放映列表键盘操作和英文绘图控件。

- Drag the divider or use the arrow keys to resize the assistant in Classic, Block, Markdown, Sheet, PDF and OFD editors. Each layout keeps its width while the editor stays open. Double-click the divider or press Enter to restore the default.

  Classic、块编辑器、Markdown、表格、PDF 和 OFD 编辑器支持拖动分隔线或使用方向键调整助手宽度。编辑器打开期间，各种布局分别记住手动宽度。双击分隔线或按回车可恢复默认宽度。

- Vue and React theme providers now inherit local token and component overrides across nested scopes and portaled panels. Editors use scoped themes and dedicated control properties for touch menus, Markdown spacing and compact layouts.

  Vue 和 React 的主题提供器支持在嵌套区域和浮层中继承局部主题变量与组件配置。编辑器通过局部主题和组件属性统一设置触屏菜单、Markdown 间距和紧凑布局。

- Classic now applies a table fill once when you finish picking a color. File language menus, password prompts, history filters and page settings share controls across editors. The OFD file menu stays open after editing text. The flowchart template picker groups categories in a dropdown, and outline and slide effects now show the current choice in a shared list or gallery.

  Classic 表格拖动选色时只在松手后写入一次。各编辑器共用语言菜单、打开密码弹窗、历史记录筛选和页面设置控件。OFD 编辑文字后打开文件菜单，焦点会留在菜单内。流程图模板分类收进下拉框，轮廓和演示稿效果通过列表或预设图库标明当前选项。

## 0.3.3

### Patch Changes

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

## 0.3.2

### Patch Changes

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

## 0.3.1

### Patch Changes

- Export the workbook, a worksheet, or a selection as editable QuireKit multi-view tables. Review the field types and optionally group records in a board before downloading the Markdown document. MD Editor keeps a single extension when re-saving an opened Markdown file.

  将工作簿、当前工作表或选区导出为可编辑的 QuireKit 多维表格。下载 Markdown 前可核对字段类型，也可选择一列生成分组看板。MD Editor 重新保存已经打开的 Markdown 文件时只添加一次扩展名。

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The Markdown editor lets a panel widen or take the start of the page with the document beside it, through the panel's `layouts` and `setLayout`, and its assistant offers the side, wide and full-page layouts. The Classic assistant offers a wide layout that widens the right sidebar while it shows.

  Markdown 编辑器允许面板经 `layouts` 与 `setLayout` 加宽，或占据页面左侧、文档在旁预览，其 AI 助手提供侧边、宽屏与整页三种布局。Classic 的 AI 助手提供宽屏布局，显示时加宽右侧栏。

- The Markdown editor accepts host insertions through `insertions`, listed in the toolbar insert menu, the / menu and the block menus; the block is written at the place the menu opened once the host resolves it. Mind maps and flowcharts stored without a preview picture can now be previewed and downloaded from the picture drawn in the document, read-only included. The mind map editor accepts `topicActions`, host commands on the topic context menu.

  Markdown 编辑器新增 `insertions`，宿主提供的插入项出现在工具栏插入菜单、/ 菜单和块菜单中，宿主给出内容后写到打开菜单时的位置。没有保存预览图的思维导图和流程图，现在用正文里画出的图片预览和下载，只读时同样可用。思维导图编辑器新增 `topicActions`，宿主可往主题右键菜单添加命令。

- A narrow window on a desktop computer, such as an editor in a side panel, keeps the desktop toolbar and selection toolbar; the mobile dock, selection menu and bottom-sheet dialogs appear only on narrow touch screens. Host selection actions now also appear in the mobile selection menu.

  电脑上的窄窗口（例如放在侧边栏里的编辑器）继续使用桌面工具栏和选区工具栏，只有窄的触屏设备才显示移动端底栏、选区菜单和底部弹出的对话框；宿主提供的选区命令也会出现在移动端选区菜单里。

## 0.1.0

### Patch Changes

- The Markdown document assistant now knows the editor's blocks beyond plain Markdown: callouts, collapsible blocks, highlight blocks, definition lists, formulas and footnotes are listed with their syntax, and agents use them where the content calls for them. Flowcharts and mind maps can be written by headless agents without a renderer; editors draw a missing preview when they show the figure.

  Markdown 文档助手现在了解编辑器在普通 Markdown 之外的块：提示框、折叠块、高亮块、定义列表、公式和脚注都附带写法说明，Agent 会按内容选用。没有渲染器的无头 Agent 也能写入流程图和思维导图，编辑器显示时会现场画出缺少的预览图。

- The block handle stays in place while an input method is composing instead of disappearing until the text is committed; drags and menus wait for the composition to end. The handle also keeps its own size and corner radius, so a host theme with larger control heights or rounder surfaces no longer turns it into a pill.

  输入法组合期间块手柄保持显示，不再等到上屏才重新出现；拖动和菜单在组合结束后恢复。手柄的尺寸和圆角改为固定值，宿主主题调大控件高度或圆角时不再变成胶囊形。

- Hosts can take over editing of images they recognise through the new `imageEdit` option, for example to open an embedded mind map in its own editor instead of the image dialog.

  宿主可以通过新增的 `imageEdit` 选项接管它能识别的图片的编辑，例如把嵌入的思维导图交给导图编辑器打开，而不是打开图片对话框。

- Show only the editor's selection ring on images and diagrams: focus returning to an object, such as from a closing dialog, selects it again, and objects no longer draw the browser's focus or pressed outline.

  图片与图表只显示编辑器自己的选中框：焦点回到对象上（例如关闭弹窗后）会重新选中它，对象不再显示浏览器自带的焦点与按下描边。

- The insert button on empty lines keeps the same fixed size and corner radius as the block handle, so a host theme with larger control heights or rounder surfaces no longer turns it into a circle or shifts it off the line's center. Both rail buttons sit 4px further left, leaving a gap before the active block's background. `quireBlockHandleRadius` is exported for rail buttons that sit next to the handle.

  空行的插入按钮改用和块手柄相同的固定尺寸与圆角，宿主主题调大控件高度或圆角时不再变成圆形，也不再偏离行中心。块手柄和插入按钮整体左移 4px，不再贴着当前块的背景。新增导出 `quireBlockHandleRadius`，供手柄旁的边栏按钮使用。

- The contact picker opened by typing `@` and the document picker opened by typing `[[` no longer appear at the top-left corner for one frame before jumping to the caret. Like the slash menu, they now live in the layer that scrolls with the document: they open in place on the first frame and stay attached to their line while scrolling.

  输入 `@` 打开的联系人面板和输入 `[[` 打开的文档搜索面板，不再先出现在左上角、下一帧才跳到光标处。它们和斜杠菜单一样放进随文档滚动的层：第一帧就在最终位置，滚动时贴着所在的行。

- The slash menu no longer appears at the top-left corner for one frame before jumping to the caret. It now lives in the layer that scrolls with the document: it opens in place on the first frame, stays attached to its line while scrolling, flips above the line when there is no room below, and scrolls its list when the visible height is short.

  斜杠菜单不再先出现在左上角、下一帧才跳到光标处。菜单改放在随文档滚动的层里：第一帧就在最终位置，滚动时贴着所在的行，下方空间不够时翻到上方，可见高度不足时列表在内部滚动。

- Links to paths with Chinese or other non-ASCII characters show the address as written on the link card and in the link dialog instead of its percent-encoded form, and applying the dialog without changing the address leaves the source as it was.

  链接到含中文等非 ASCII 字符的路径时，链接卡片和链接对话框按原文显示地址，不再显示百分号编码；在对话框中未改地址直接应用时，源码保持原样。

- `@quirekit/ui` no longer exports `./styles.css`: component styles come from `@quirekit/unocss-preset`, either as the precompiled `@quirekit/unocss-preset/quirekit.css` or through `presetQuireKit()`, and the export pointed at a file the build no longer produces. The MD Editor setup examples import `quirekit.css` instead.

  `@quirekit/ui` 不再导出 `./styles.css`：组件样式由 `@quirekit/unocss-preset` 提供，可以引入预编译的 `@quirekit/unocss-preset/quirekit.css`，也可以使用 `presetQuireKit()`；原来的导出指向一个构建已不再生成的文件。MD Editor 的接入示例改为引入 `quirekit.css`。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

## 0.0.3

### Patch Changes

- The selection toolbar now sits in the layer that scrolls with the document, so it stays attached to the selected text while scrolling instead of trailing a frame behind. It re-measures only when the selection, the content size or the window changes, and moves below the selection when the sticky toolbar would cover it.

  选区工具条改为放在随文档滚动的那一层里：滚动时它贴着选中的文字一起走，不再慢一帧。只有选区、正文尺寸或窗口变化时才重新测量；上方会被吸顶工具栏挡住时改到选区下方。

## 0.0.2

### Patch Changes

- A `#` typed without its space now stays visible as text and becomes a heading when the space is typed, instead of switching to heading size before the space.

  只输入 `#`、还没输入空格时按文字显示，输入空格后才变成标题；之前会在输入空格前就切换成标题字号。

- A list marker typed without its space, such as `-` or `1.`, now stays visible as text, and becomes a list item when the space is typed, instead of already showing a bullet that a following space seems not to change.

  只输入列表标记、还没输入空格时（如 `-`、`1.`），它会作为文字显示，输入空格后才变成列表项；之前会提前显示圆点，导致接着输入空格看起来没有任何变化。

- MD Editor block editing is consistent across Chrome, Safari and Firefox: Backspace on an empty list item, including one with trailing spaces, peels it like any other item instead of moving the caret through invisible spaces; leaving a list or quote with Enter no longer joins text typed afterwards to the next paragraph; Enter before a heading's text opens a paragraph above it; Backspace and Delete next to code blocks, tables, containers and dividers no longer break them; Left and Right step over dividers and rendered previews; text typed after a bold, link or other style that ends a line stays outside it in Firefox.

  MD 编辑器的块编辑在 Chrome、Safari 与 Firefox 中表现一致：空列表项（含尾随空格）退格与其他条目一样逐层剥离，不再在看不见的空格间来回移动光标；回车退出列表或引用后打的字不再并进下一段；标题开头回车在上方新开段落；代码块、表格、容器和分隔线旁的退格与 Delete 不再破坏结构；左右方向键越过分隔线和渲染预览；Firefox 中在行尾的加粗、链接等格式后打字留在格式外。

- Clicking below the end of a document, including the empty area under the editor, writes at the end as in rich editors: after a code block, table, divider, diagram or formula it opens a new paragraph instead of entering the block or placing the caret before a diagram.

  点击文档末尾下方（包括编辑器下方的空白区域）时与富文本编辑器一致地在末尾继续书写：最后是代码块、表格、分隔线、图表或公式时会新开段落，不再进入块内或把光标放到图表前面。

- Enter after typing a container opener such as `::: note` or `$$` adds the closing marker, as typing a code fence does, so the rest of the document is no longer swallowed into the unclosed block; `$$` then opens the formula editor.

  输入 `::: note` 之类的容器开头或 `$$` 后回车会补上收尾标记（与输入代码围栏一致），文档其余部分不再被并入未闭合的块；`$$` 回车后会直接打开公式编辑器。

- Input-method text composed beside a divider or rendered preview also goes into a new paragraph when the composition starts without a preceding key press.

  在分隔线或渲染预览旁用输入法输入时，即使组合开始前没有按键事件，文字也会进入新段落。

- The empty first row of a container's body keeps its line instead of collapsing into a separator, so the caret shows inside the container and stays put when typing begins.

  容器正文的空首行保留行高，不再被折叠成分隔行，光标显示在容器内，开始输入时也不再跳动。

- Deleting or typing over a selection that runs from one block into a heading, list item or quote joins the remaining text into the first block without leaving `#`, `-` or `>` behind as text, and a code block or table it reaches stays separated from the text before it by a blank line.

  删除或输入替换从一个块延伸到标题、列表项或引用中的选区时，剩余文字并入第一个块，不再把 `#`、`-` 或 `>` 留成普通文字；选区触及的代码块或表格仍与前面的文字保持空行分隔。

- Rich-editor typing rules stay out of source editing: in the source view a typed `|` in a table and `(` after `]` are plain characters again, Backspace before a style that starts a block deletes the visible marker wherever markers are shown, and clicking below the document places the caret at its end instead of leaving the editor unfocused.

  富文本编辑器的输入规则不再影响源码编辑：源码视图中表格里输入的 `|` 和 `]` 后输入的 `(` 恢复为普通字符；在显示标记的视图中，块开头样式前的退格删除可见的标记字符；点击文档下方会把光标放到文末，不再让编辑器失去焦点。

- Blocks inserted from the slash, block and insertion menus are now empty instead of carrying sample text such as "New paragraph" or "New heading". The caret lands where typing fills the block: in the heading, list item, first table cell, code block or container body; a definition list selects its required term. Insertion payloads mark that position with `SOURCE_CARET`.

  斜杠、块菜单和插入菜单插入的块不再带“新的段落”“新的标题”之类的示例文字，而是空块；光标直接落在标题、列表项、表格首格、代码块或容器正文中，可以立即输入；定义列表必须有术语，插入后术语处于选中状态。插入内容用 `SOURCE_CARET` 标记光标位置。

- An empty paragraph row, such as the one Enter opens after a code block or table, keeps paragraph spacing, so the first character typed into it no longer moves it.

  空段落行（例如在代码块或表格后回车新开的行）保留段落间距，在其中输入第一个字符时不再移动位置。

- Code blocks and previews follow rich editors: typing ` ```js ` and Enter makes a JavaScript block instead of putting `js` in the code, a habitual Enter right after typing ` ``` ` no longer adds a blank first line, and text typed or composed at the edge of a divider, diagram or formula preview goes into a new paragraph beside it instead of above the block or into the divider.

  代码块与预览块的输入与富文本编辑器一致：输入 ` ```js ` 后回车生成 JavaScript 代码块，`js` 不再进入代码；输入 ` ``` ` 后顺手回车不再多出空首行；在分隔线、图表或公式预览边缘打字或用输入法输入时，文字进入其旁边的新段落，不再跑到块上方或并入分隔线。

- Format shortcuts on a selection follow rich editors: a selection that partly overlaps or contains bold text becomes one bold span, a selection inside bold text removes bold from only that part, a selection of a whole styled span with its markers toggles it off, and a selection across paragraphs, headings, list items or table cells formats each part.

  有选区时的格式快捷键与富文本编辑器一致：与粗体部分重叠或包含粗体的选区会合并成一段粗体；在粗体内部选中一部分只取消该部分；连同标记选中整段样式时取消该样式；跨段落、标题、列表项或表格单元格的选区会逐块应用格式。

- Format shortcuts with no selection follow rich editors: at the end of bold, italic or other styled text the shortcut keeps the existing style and stops it for what is typed next, anywhere in a line; a style started in the middle of text and left without typing leaves no empty markers behind, pressing the shortcut again cancels it, and Enter drops it.

  无选区时的格式快捷键与富文本编辑器一致：在粗体、斜体等样式文字的末尾按快捷键，会保留已有样式、只对后续输入停止该样式，行中间同样如此；在文字中间开启的样式若未输入就离开，不会留下空标记，再按一次快捷键即取消，回车时也会去掉。

- Input-method composition follows the ProseMirror and CodeMirror precedents more closely: pasting while a composition is open is left to the browser, a composition whose end the browser never reported also ends when the editor loses focus, and editing above a heading no longer rebuilds its fold control, so nearby components stay mounted while composing and undoing.

  输入法组字更贴近 ProseMirror 与 CodeMirror 的做法：组字过程中粘贴交给浏览器处理；浏览器没有报告组字结束时，编辑器失焦也会结束组字；在标题上方编辑不再重建其折叠按钮，组字与撤销时附近组件保持不动。

- Typing after a link or bold text that ends a line no longer extends it or splits the link source: End, ⌘→, clicks and the document end land after the closing markers, nested styles such as a bold link included, and toggling the style there stops it instead of removing it. Links are written without angle brackets unless the address needs them, ampersands stay readable, and the document view keeps room below the caret while writing.

  在行尾的链接或加粗后继续输入，不会再并进格式或切断链接源码：End、⌘→、点击行尾和文档末尾都落在收尾标记之后（加粗的链接等嵌套样式同样如此），在那里按格式快捷键只停止后续文字的格式，不移除已有格式。链接地址只在必要时才加尖括号，`&` 不再被转义；文档视图写作时光标下方保留空白。

- Selecting a heading, list item or quote line to its start, as Shift+Home does, selects its text, so deleting it keeps the empty heading, list item or quote for the next text, as in rich editors; select-all still removes whole blocks.

  像 Shift+Home 那样把标题、列表项或引用行选到行首时只选中其文字，删除后保留空的标题、列表项或引用供继续输入，与富文本编辑器一致；全选仍会删除整个块。

- List shortcuts and toolbar buttons follow rich editors: with the caret in an item of another kind, the whole list level changes kind instead of splitting off that item, and turning the list off for one item leaves a paragraph apart from the list halves instead of joining it to the item above.

  列表快捷键与工具栏按钮与富文本编辑器一致：光标位于另一种列表的项中时整层列表一起转换，不再只拆出当前项；对单项取消列表时留下与前后列表分开的段落，不再并入上一项。

- Arrow keys in live preview no longer jump back at the start of a nested list item: the indentation before a list marker is never a caret stop. Moving into a code block stops on its fence row, which is revealed for editing, so Left returns to where Right started.

  实时预览中方向键在嵌套列表项开头不再往回跳：列表标记前的缩进不再是光标停靠点。向右进入代码块时会停在展开的围栏行（可直接修改语言），再按左键回到原处。

- The current block highlight moves as soon as the pointer is pressed in another block, and returns with the caret right after a view switch.

  当前块高亮在另一个块里按下鼠标时立即跟过去，切换视图后也随光标立即出现。

- The block handle and the empty-line insert button become quiet hairline chips with a muted grip, and block icons in the handle, slash menu and insert list are tinted by block family; diagrams, databases, whiteboards, mind maps, footnotes, tasks and duplication get their own icons.

  块手柄与空行插入按钮改为发丝描边的轻量样式，拖拽点改为浅灰；手柄、斜杠菜单和插入列表中的块图标按块类型着色；文本绘图、多维表格、白板、思维导图、脚注、待办与创建副本改用各自专属的图标。

- The block menu lays its twelve conversions out in two even rows of heading icons, separates them from the actions below, and gives inserting above or below its own icons distinct from moving.

  块菜单的十二个转换项改为两行等宽的图标网格（标题也使用图标），与下方操作之间加回分隔线；上方插入、下方插入改用与上移、下移不同的专属图标。

- Enter in a table cell breaks the line inside the cell, written as `<br>` in GFM; the break reads as a line break, moves and deletes as one character, and renders as a line break in reading views without the HTML opt-in. Tab in the last cell still adds a row.

  在表格单元格里按回车会在格内换行，GFM 中写作 `<br>`；它显示为换行，光标移动和删除时视为一个字符，阅读视图无需开启 HTML 也会渲染为换行。在最后一格按 Tab 仍会新增一行。

- The comment list opens in the rail column when the document layout has room for it, so it no longer covers the page; the side drawer used elsewhere no longer dims the page either.

  评论列表在文档布局放得下时直接在右侧评论栏打开，不再遮挡页面；其他情况使用的侧边抽屉也不再让整页变暗。

- The editor instance gains `setCommentRailVisible()` to hide and show the comment rail, so readers can give the document the full width.

  编辑器实例新增 `setCommentRailVisible()`，可以收起和展开右侧评论栏，让正文使用完整宽度。

- An empty row before a container's closing fence stays visible with paragraph spacing, so typing after pressing Enter twice in a container does not move the text.

  容器结束标记前的空行保持可见并带段落间距，在容器里连按两次回车后打字，文字位置不再跳动。

- Delete removes an empty list item or quote row and joins the next block's first line without breaking what remains of it, front matter keeps its closing fence, and Shift+Enter before an item's text or in an empty item no longer breaks the list.

  Delete 会移除空列表项或引用空行，在行尾并入下一块首行时不破坏下一块其余部分，frontmatter 保留结束线；在条目文字前或空条目里按 Shift+回车不再把列表弄坏。

- The full-page document layout reads at article rhythm: a 15px body with a 24px line, 12px between blocks, and more space above higher headings.

  整页文档布局采用文章阅读节奏：正文 15px、行高 24px，块间距 12px，越高级的标题上方留白越多。

- List editing in MD Editor now follows rich-text editors: Backspace at an item's start, empty or not, moves a nested item out one level and turns a root item, task included, into a paragraph, and Backspace on the empty row after a list returns to the last item; Delete at the end of text pulls the next item up without its marker; Enter on an empty item in the middle of a list splits it; text typed after Shift+Enter stays in the same paragraph. `changeListIndent` is exported from `@quirekit/msfe-prose`.

  MD 编辑器的列表操作改为富文本编辑器的习惯：条目开头退格（含空条目）时嵌套项退一级、根条目（含任务项）变成段落，列表后的空行退格回到最后一项末尾；正文末尾按 Delete 把下一项文字接上来且不带标记；列表中间的空项回车会拆开列表；Shift+Enter 后打的字留在同一段。`@quirekit/msfe-prose` 导出 `changeListIndent`。

- `MdEditor` accepts `selectionActions`, host commands shown on the desktop selection toolbar that receive the selected Markdown and its source lines.

  `MdEditor` 新增 `selectionActions`，可以在桌面选区工具栏加入宿主命令，并拿到选中的 Markdown 原文和所在行。

- MD Editor adds keyboard shortcuts for inline formats, headings, lists and the code block, shows each shortcut in the toolbar tooltips, and opens a shortcut reference with Mod-/ or the toolbar's keyboard button. Toolbar entries and Tooltip content accept a `shortcut` to display.

  MD 编辑器为行内格式、标题、列表和代码块加上快捷键，工具栏提示显示对应按键，按 Mod-/ 或点工具栏的键盘按钮可打开快捷键一览。工具栏条目与 Tooltip 内容新增 `shortcut` 用于显示按键。

- The `MdEditor` instance gains `showComments()`, so a host can open the comment list from its own controls.

  `MdEditor` 实例新增 `showComments()`，宿主可以从自己的控件打开评论列表。

- The README now shows the full standalone setup: the shared stylesheet, the icon and theme providers, and what single-script bundles must include.

  README 补充了不依赖现有应用的完整接入方式：公共样式、图标和主题 Provider，以及打包成单个脚本时需要包含的内容。

- Enter between blocks opens one visible row instead of two that shrink once typing starts, and Enter on an empty list item outdents it together with its children instead of leaving them behind as an indented code block.

  在块之间回车只出现一行可输入的空行，不再先出现两行、打字后又收缩；在空列表项上回车时，子项随它一起减少缩进，不再被留下变成缩进代码块。

- Render further ahead while scrolling through the new `EditorView.scrollViewportMargin` facet, paint text-like placeholders on ranges that are not rendered yet, and limit selection-match highlights to source mode, so fast scrolling flashes white less and selecting stays responsive.

  通过新增的 `EditorView.scrollViewportMargin` 在滚动时往前多绘制，在尚未渲染的区域显示文本状占位，并把相同文本高亮限定在源码模式，减少快速滚动闪白，选区也更跟手。

- Clicking right below a container, code block or table that ends the document, or pressing ArrowDown on its last row, opens a paragraph after it instead of trapping the caret inside.

  文档以容器、代码块或表格结尾时，紧贴其下方点击或在最后一行按 ↓，都会在后面新开段落，光标不再被困在块内。

- Empty headings show their level and the empty paragraph holding the caret hints at the slash menu, as rich editors do; empty list items, code, tables and front matter show no hint.

  空标题会显示它的级别，光标所在的空段落会提示斜杠菜单，与主流富文本编辑器一致；空列表项、代码块、表格和 frontmatter 不显示提示。

- Enter at a list item's text start keeps the empty item above as a list item, Enter on an item's line after Shift+Enter starts the next item (renumbering ordered lists), and the empty row after Shift+Enter no longer shifts when typing starts.

  在列表项文字开头回车时，上方留下的空项仍是列表项；Shift+回车后的行再按回车会开始下一项（有序列表自动续号）；Shift+回车留下的空行开始输入时不再跳动。

- Enter in a quote starts a new paragraph inside it, Shift+Enter keeps a line break, and Enter on the opened empty paragraph leaves the quote without an empty quoted line.

  在引用里按回车会在引用内新开一个段落，Shift+回车仍是段内换行；在新开的空段落上回车会离开引用，不留空的引用行。

- A selection that leaves its table cell paints every cell it touches whole, including the cells where it starts and ends, instead of only the endpoint text; a selection inside one cell still follows its text.

  选区一旦跨出所在单元格，所有与之相交的单元格（包括起点和终点所在的格子）都整格高亮，不再只高亮端点处的文字；只在一个单元格内的选区仍然贴着文字绘制。

- A selection across blocks paints along the selected text of every line instead of filling whole block boxes; table cells and previews it covers are painted whole, and a code block's toolbar row stays unpainted.

  跨块选区改为沿每一行被选中的文字绘制，不再整块铺满；被覆盖的表格单元格与预览块整体高亮，代码块的工具栏行不再被选中。

- Typing no longer re-renders toolbar controls whose state did not change, and reference parsing skips a redundant tree walk, which makes keystrokes cheaper in long documents.

  打字时不再重新渲染状态未变的工具栏控件，引用解析也省去一次多余的遍历，长文档按键开销更低。

- Mod-Alt-V steps through the document, live preview, source and reading views when `view` is bound with `v-model:view`, and every view switch leaves focus in the document.

  用 `v-model:view` 绑定视图时，`Mod-Alt-V` 可依次切换文档、实时预览、源码与阅读视图；每次切换视图后焦点都回到文档。

- Pasting follows rich editors: HTML from web pages and documents arrives as Markdown headings, emphasis, links, lists, quotes, code and tables instead of one line of plain text; a URL pasted over selected text links it; text pasted into a table cell stays in that cell, pasted lines continue the list item or quote they land in, a pasted list becomes sibling items, and the caret ends after pasted styled text.

  粘贴与富文本编辑器一致：来自网页和文档的 HTML 会转成 Markdown 的标题、强调、链接、列表、引用、代码和表格，不再变成一行纯文字；在选中文字上粘贴网址会生成链接；粘贴到表格单元格的文字留在该单元格内，粘贴的多行文字延续所在的列表项或引用，粘贴的列表成为同级列表项，粘贴带样式的文字后光标位于其后。

- The precompiled `quirekit.css` now includes the layout utilities used by MD Editor, so hosts without UnoCSS get correct dialogs and no longer see the browser's native file control when inserting an image.

  预编译的 `quirekit.css` 现在包含 MD Editor 用到的布局工具类，未接入 UnoCSS 的应用对话框布局正确，插入图片时也不再出现浏览器原生的文件选择控件。

- Select items accept a `shortcut` shown beside the label, and MD Editor's text style menu lists the heading shortcuts.

  Select 选项新增 `shortcut`，显示在名称旁；MD 编辑器的文字样式菜单列出各级标题的快捷键。

- The caret no longer jumps when typing the first character on an empty quote row or an empty code block line: the empty row is drawn where its text will be.

  在空引用行或空代码行输入第一个字符时，光标不再跳动：空行就画在文字将出现的位置。

- Backspace before bold, a link or another style that starts a list item, heading or quote acts at the start of that block as rich editors do: the list item peels, the heading or quote becomes a paragraph, and the style stays; Backspace and Delete beside nested styles never remove a hidden link or style marker.

  在列表项、标题或引用开头的粗体、链接等样式前按退格时，与富文本编辑器一致地作用于该块开头：列表项逐层剥离，标题或引用变为段落，样式保留；在嵌套样式旁退格或 Delete 不会删掉隐藏的链接或样式标记。

- Backspace and Delete next to bold, italic, inline code, links and other inline styles delete a visible character as in rich editors instead of removing the style: the character before or after the style, or the style's own first or last character, and a paragraph that starts with a style joins the paragraph or heading above it.

  在粗体、斜体、行内代码、链接等行内样式旁按退格或 Delete 时与富文本编辑器一致地删除一个可见字符，不再取消样式：删掉样式前后的字符，或样式自身的首尾字符；以样式开头的段落会并入上方的段落或标题。

- The caret at the start of a table cell in the document view now stays inside that cell instead of drawing a full-height line on the border with the previous cell, including while composing. Highlight blocks now use the full width: the icon sits at the start of the first row and later rows and paragraphs begin at the block's left edge, and an empty highlight block keeps one row of height.

  文档视图中表格单元格开头的光标不再画成上一格边框上的整行竖线，组字时也一样，光标停在本单元格内。高亮块改为全宽排版：图标只占第一行开头，后续行与段落从块的左边缘开始；空高亮块保留一行高度。

- Table cells keep their structure while typing: a typed `|` is cell text, Backspace at the start and Delete at the end of a cell do nothing instead of removing padding and then the cell border, Shift+Enter no longer breaks the row, and Enter after a header row such as `| a | b |` creates the table with an empty first row.

  在表格单元格中输入时保持表格结构：输入的 `|` 作为单元格文字；在单元格开头按退格、末尾按 Delete 不再先删空格再删边框；Shift+Enter 不再拆断表格行；输入 `| a | b |` 这样的表头行后回车会生成带空白首行的表格。

- Typing Markdown link and style syntax works as in rich editors: `(` after a bracketed label no longer adds `)`, so the destination can be typed before the link forms, and after typing a closing `)`, `**`, `*`, `` ` `` or `~~` the caret stays after the finished link or style instead of jumping back inside it.

  输入 Markdown 链接和样式语法与富文本编辑器一致：在方括号文字后输入 `(` 不再自动补 `)`，可以先输完网址再成链接；输入收尾的 `)`、`**`、`*`、`` ` `` 或 `~~` 后，光标留在完成的链接或样式之后，不再跳回里面。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

- In the document view every Left or Right press now moves the visible caret: one press at the start of a nested list item reaches the previous line, a line break written as `<br>` takes one press in each direction, and moving across a formula and a divider stops at the same places in both directions. The current-block background no longer shifts left while typing with an input method in Safari.

  文档视图中每次按左右键，看得见的光标都会移动：嵌套列表项开头按一次左键即到上一行；`<br>` 换行左右各按一次即可越过；在公式与分隔线之间来回移动，两个方向停在相同位置。Safari 中用输入法输入时，当前块背景不再向左偏移。

- Enter always moves the caret visibly: on the empty last row after a code block or table it no longer appears to do nothing the first time, and on a divider it opens a paragraph below instead of above.

  回车总能让光标明显移动：在代码块或表格后的末尾空行上，第一次回车不再看似无效；在分隔线上回车会在其下方新开段落，而不是在上方。

- When WebKit drops the end of an input-method composition, editing recovers on the next key, pointer press or blur instead of staying in composition mode, so drag selection, list editing and the current block highlight keep working; the highlight also stays on the block while its text is being composed, and an empty-row hint never draws over the row above.

  WebKit 丢失输入法组字的结束事件时，编辑器会在下一次按键、鼠标按下或失焦时恢复，不再卡在组字状态，拖选、列表编辑和当前块高亮都能正常工作；组字期间当前块高亮保持显示，空行提示也不会再压在上一行上。

# @quirekit/md-editor-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Block links and web cards use shared actions in Vue and React. On phones, opening a link shows its actions together. Markdown keeps the same text width when switching to reading mode with comments.

  块编辑器的链接和网页卡片共用操作定义，手机端点按链接即可看到全部操作。有批注的 Markdown 文档切换到阅读模式时保持正文宽度。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Classic now uses the same default extensions in Vue and React, including links. An instance can replace a built-in extension by name. Markdown applies the same defaults and plugin order in both hosts. Block, flowchart and mind map integrations can use the same session factories as the built-in editors. Existing imports continue to work.

  Vue 和 React 的 Classic 现在使用同一套默认扩展，包含链接。每个实例都可以按名称替换内置扩展。Markdown 在两端采用相同的默认值和插件顺序。接入块编辑器、流程图和思维导图时，可以直接复用成品编辑器的创建函数。原有导入路径继续可用。

- Embedded data views use the host language and the same compact dialog layout in Vue and React. In a text diagram, Escape closes source search without discarding the draft. Closing or replacing a React graphic editor releases its document selection once.

  嵌入的多维表格沿用宿主语言，Vue 与 React 共用窄屏弹窗布局。编辑文本绘图时，按 Esc 可关闭源码搜索并保留草稿。关闭或切换 React 图形编辑器时，原文档选区只释放一次。

- Use the Markdown assistant in React with the same document actions and provider settings as Vue. The React and framework-neutral entry points load independently of Vue.

  Markdown 助手提供独立的 React 入口，与 Vue 共用文档操作和服务设置。React 入口和无框架入口均可独立于 Vue 加载。

- Markdown hosts can supply the export gallery through `renderExportTemplates`. The editor shows the picker when a gallery and template storage are provided, and no longer bundles the commercial gallery by default.

  Markdown 宿主可以通过 `renderExportTemplates` 接入导出模板库。提供模板库和存储后才显示选择入口，编辑器不再默认依赖商业模板库。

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

- The Markdown editor exposes file and comment actions through the React ref. Opening a document comment on touch screens closes the discussion list and focuses the composer in both products.

  Markdown 的 React 引用支持文件和批注操作。触屏上添加全文评论时，两个框架都会收起讨论列表并聚焦输入框。

- The React Markdown editor now shares the Vue document property controls, including typed YAML edits, collapsed lists, source-only values, localized errors and focus recovery. Both adapters submit changes against the original header revision.

  React Markdown 编辑器与 Vue 现已共用文档属性的编辑规则，支持按类型编辑 YAML、折叠列表和查看复杂字段的源码。两端使用相同的中英文错误提示与焦点恢复规则，保存时均校验打开表单时的文档版本。

- Markdown now keeps the original source available if startup fails, distinguishes toolbar notices from editor failures, and closes obsolete import and insertion dialogs on document replacement. Switching a view from a host control also returns focus to the document.

  Markdown 启动失败时可展开并复制原文，工具栏提示和编辑器错误分开显示。替换文档会关闭旧的导入和插入弹窗。从宿主切换视图后，焦点回到文档。

- Markdown export galleries can provide a complete dialog. The host receives the active template revision and can cancel or choose a style without nesting dialogs.

  Markdown 支持接入自带弹窗的导出模板库。宿主能取得当前选用的模板版本，可直接取消或选择模板，避免出现两层弹窗。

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

- React Markdown uses the shared reading styles and components, comment threads and file actions. Open embedded diagrams and tables for editing, review history and choose an export template in the workspace.

  React Markdown 复用阅读样式与组件、批注会话和文件操作。可在工作区编辑内嵌图形及表格、查看历史记录并选择导出模板。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Block, Markdown, OFD and presentation hosts load React diagram editors through one lazy entry. Closing a dialog or replacing its document releases the captured target once.

  块编辑器、Markdown、OFD 和演示文稿共用按需加载的 React 图形编辑入口。关闭对话框或更换文档时只释放一次编辑目标。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- The public editor styles now include their embedded drawing workspaces. OFD and PDF diagram dialogs use the diagram theme so the document accent does not change a saved image.

  宿主的公开样式入口已包含嵌入式图形工作区。OFD 和 PDF 图形弹窗使用图形主题，宿主强调色不会改变图表保存后的外观。

- Vue and React now apply the same editing rules for read-only search, comments, authorization, document fields, page orientation, diagram playback and Markdown insertion. OFD indent controls work in React. Both hosts share guards for PDF text movement, slide history and transitions, worksheet visibility, pivot fields and print settings. Existing imports and plugin entry points remain available.

  Vue 和 React 统一了只读查找、评论、授权、文档域、页面方向、流程图播放和 Markdown 插入规则。修复 React 版 OFD 缩进按钮不生效的问题。两端共用 PDF 文字移动、幻灯片历史与切换、工作表可见性、透视表字段和打印设置的操作条件。保留原有导入路径与插件入口。

- Use the same file detection for Word imports in Vue and React, including legacy DOC files with a DOCX extension when a conversion worker is supplied. React workspaces gain shared toolbar commands and plugin contributions, a Classic outline and document status, and additional spreadsheet, presentation, PDF, OFD, Markdown and diagram controls.

  Vue 和 React 共用 Word 文件识别逻辑，接入转换 Worker 后也能打开误用 DOCX 后缀的旧版 DOC。React 工作区支持共享工具栏命令和插件扩展，补充了 Classic 大纲与文档状态，以及表格、演示、PDF、OFD、Markdown 和图形编辑工具。

- Classic, PDF, OFD and presentation editors keep the complete drawing tools. Block Editor and Markdown applications can pass whiteboardExtensions to enable additional tools for a document. React graphic dialogs accept the same preset.

  Classic、PDF、OFD 和演示文稿编辑器继续提供完整的白板工具。块编辑器和 Markdown 宿主可用 whiteboardExtensions 为当前文档添加插件，React 图形弹窗也支持传入同一套配置。

- Whiteboard rename dialogs in Vue, React and Markdown share validation, read-only handling and retry behavior. Renaming preserves the drawing.

  Vue、React 和 Markdown 中的白板重命名共用名称校验、只读判断和重试逻辑。修改名称会保留原有画面。

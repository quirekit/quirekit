# @quirekit/editor-ui-react

## 0.5.4

### Patch Changes

- Spreadsheet, presentation, PDF and OFD editors take `colorScheme: "light" | "dark"`, so a host page can keep them in step with its own appearance. The spreadsheet, presentation and OFD `Editor` also have `setColorScheme()` for switching while a file is open. Pages, slides and cells keep their own colors.

  表格、演示、PDF 和 OFD 编辑器新增 `colorScheme: "light" | "dark"`，接入页面可以让编辑器跟随自己的外观。表格、演示和 OFD 的 `Editor` 还提供 `setColorScheme()`，文件打开时也能切换。纸面、幻灯片和单元格的颜色不变。

- Embedded editors can show the host's own commands in their File menu: `embedded.fileItems` supplies the entries and `embedded.onFileSelect` receives the choice, so a page needs only one menu. The Vue PDF editor and the OFD editor accept `readOnly` for viewing only, the spreadsheet accepts `formulaBar: false`, and the AI chat accepts `startView: "composer"` to show only the message box before the first message.

  嵌入的编辑器可以在“文件”菜单里显示宿主自己的命令：`embedded.fileItems` 提供菜单项，`embedded.onFileSelect` 接收选择，页面只需一个菜单。Vue 版 PDF 编辑器和 OFD 编辑器支持 `readOnly`，只供查看；表格支持 `formulaBar: false`；AI 对话支持 `startView: "composer"`，第一条消息之前只显示输入框。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Every document editor can hand its document name, opening, saving and interface language to the host page with `embedded`. Pass an object to leave out the header or the File menu, remove individual commands with `hiddenFileItems`, or place your own controls in the header with `start` and `end`.

  各文档编辑器可用 `embedded` 把文档名、打开、保存和界面语言交给宿主页面。传入对象时，可以隐藏顶栏或“文件”菜单，用 `hiddenFileItems` 移除单个命令，用 `start` 和 `end` 在顶栏放置自己的控件。

## 0.5.0

### Patch Changes

- Desktop assistants share keyboard and pointer resizing, including cancellation and per-layout width preferences. React also uses the same welcome tasks, template proportions and expanded template descriptions as Vue.

  桌面助手共用键盘与拖拽调整宽度的逻辑，支持取消拖拽并为不同布局分别记住宽度。React 与 Vue 也共用欢迎任务、模板比例和展开后的模板说明。

- Keep block selection and its drag rectangle aligned when initial focus creates a trailing paragraph. Both editors clear the rectangle on release.

  块编辑器首次聚焦补齐尾段时保持框选范围与选框一致，松开后两端均清除选框。

- Share code settings, divider controls and footnote navigation across Vue and React. On phones the code settings menu opens at the bottom with readable labels.

  Vue 和 React 共用代码块设置、分隔线工具和脚注导航。手机上代码块设置从底部打开，长标签可正常阅读。

- A block that cannot be dropped where the pointer is says why on the drag preview, including when it is carried out of its own cell, text box or header.

  拖动的块放不到指针处时，拖动预览上写明原因，包括拖出所在的单元格、文本框或页眉页脚。

- React block tables now share Vue’s whole-table menu, keyboard navigation, insertion previews, row and column reordering, and edge resize handles. Both adapters use one table command catalog and toolbar context. Style and fill pickers remain available from the contextual toolbar.

  React 块表格现与 Vue 共用整表菜单、键盘导航、插入预览、行列拖动排序和边界缩放手柄。两端使用同一份表格命令清单和工具栏上下文，表格样式和单元格底色仍从上下文工具栏打开。

- Office file providers can return null when the user cancels a conversion. The active document stays open without an error.

  用户取消文件转换时，Office 文件适配器可以返回 null，当前文档会保持打开，也不会出现错误提示。

- Use ClassicEditorPopupCard to place a field name, actions and an optional value picker in a Classic editor popup. The card shares layout and styling with the Vue component. EditorTaskDialog can hide the header close button while keeping Escape available.

  React 版可用 ClassicEditorPopupCard 在 Classic 编辑器浮窗中展示字段名称、操作和可选的值选择器。卡片与 Vue 版共用布局和样式。EditorTaskDialog 可隐藏标题栏关闭按钮，仍可按 Esc 关闭。

- Classic can now open password-protected DOCX files in both the Vue and React editors. A password dialog appears when opening; a wrong password can be retried, and cancelling, also while the password is being checked, keeps the current document. Saving or exporting keeps the original password, and File › Open password… sets a password on any document, replaces it, or removes it after a confirmation. Office 2007 Standard AES encryption now opens as well and is saved back with modern Agile encryption. Unsupported encryption, damaged encrypted files and oversized files each get their own message. The password and the decrypted content stay in this device's memory and are cleared when another document is opened or the editor closes. The React open-password dialog keeps its Cancel button available while checking.

  Classic 的 Vue 与 React 编辑器都能打开设置了打开密码的 DOCX。打开时弹出密码框，输错可以重新输入，取消（包括核对密码期间）会保留当前文档。保存或导出时沿用原密码；文件菜单“打开密码…”可以给任意文档设置、修改密码，确认后也可以删除密码。Office 2007 的 Standard AES 加密现在也能打开，保存时改用新版 Agile 加密。不支持的加密方式、损坏的加密文件和超出上限的文件分别给出不同提示。密码和解密后的内容只在本机内存中，打开其他文档或关闭编辑器时清除。React 版打开密码框在核对密码期间也可以点“取消”。

- ClassicEditor and ClassicEditorWorkspace now accept a shared preset for document extensions, a native React ribbon and on-demand file operations. The default editor stays lightweight. Collapsed menus and split buttons respect the React toolbar’s bottom sheet setting. Page controls, browser fonts and embedded drawing previews can reuse the same editor UI helpers across frameworks.

  ClassicEditor 和 ClassicEditorWorkspace 可通过同一预设装配文档扩展、原生 React 功能区和按需加载的文件操作。默认编辑器继续使用轻量配置。React 工具栏折叠后的菜单和拆分按钮沿用底部弹出设置。两端可复用页面设置、浏览器字体和嵌入绘图预览的公共逻辑。

- Classic in React now previews the installed bullet and numbering presets and lets you customize the marker, starting number, indentation and font. Vue and React share the preview and editing rules. Closing the editor returns focus to the originating control, and both actions fit on narrow screens.

  React 版 Classic 现在可以预览已安装的项目符号和编号预设，并自定义标记、起始编号、缩进和字体。Vue 和 React 共用预览和编辑规则。关闭编辑器后，焦点回到原来的按钮。窄屏下也能完整显示移除列表和自定义按钮。

- React Classic presets can use the document’s section sizes and margins in both Canvas and SVG. The paper picker can disable custom dimensions separately so users can still choose a preset for the whole document.

  React Classic 预设可让 Canvas 和 SVG 按各节的纸张尺寸和页边距显示文档。纸张面板支持单独禁用自定义尺寸，选择整篇时仍能使用预设纸型。

- Classic shares its font loading, page layout, zoom and outline tracking between Vue and React. The React workspace keeps the review column aligned with the paper, uses the same touch editing tasks and shows symbol and rule choices from the shared models.

  Classic 在 Vue 和 React 间复用字体加载、页面布局、缩放与大纲跟随逻辑。React 工作区的修订栏跟随纸张定位，手机端复用编辑任务栏，符号和分隔线选项来自同一份数据。

- Use ClassicEditor for an embedded React ribbon or ClassicEditorWorkspace for document naming, local files and zoom. Both support paged Canvas and SVG editing, formatting, insertion and search. Import the Classic React stylesheet alongside UI and Editor UI. DOCX actions are available when a host supplies a converter. Vue and React share text command definitions and search rules.

  React 嵌入版 ClassicEditor 和带文档标题、本地文件菜单与缩放的 ClassicEditorWorkspace 共用分页编辑、文字格式、插入和查找替换功能。除 UI 和 Editor UI 样式外还需引入 Classic React 的样式。宿主提供转换器后可使用 DOCX 文件操作。Vue 与 React 共用文字命令定义和查找规则。

- The React Classic text inspector now shares the Vue selection model and commands for script-specific fonts, colors, underline, emphasis, WordArt, spacing and the character grid. Font pickers display mounted family labels and weight variants, and respect read-only fields.

  React Classic 文本面板与 Vue 共享选区状态和格式命令，支持分文字系统设置字体、颜色、下划线、着重号、艺术字、字符间距与字符网格。字体选择器显示已挂载字体的名称和字重，并遵循字段的只读状态。

- Keep Vue and React drawers open when iPhone Mirroring sends an off-screen mouse press before a tap inside the drawer. Tapping the backdrop still closes dismissible drawers. Stabilize the mobile Font Hub layout when editing a tested source address.

  修复 iPhone 镜像在触摸前发送屏幕外鼠标事件，导致点按面板内控件时 Vue 和 React 抽屉意外关闭的问题。允许点击遮罩关闭的抽屉仍可正常关闭。修复移动端字体中心重新编辑已测试的字体源地址时面板高度跳动的问题。

- Keep office menus inside their editor and use the same icon registry in embedded workspaces and dialogs. Flowchart alignment now closes when the selection or document changes, so a pending command cannot move different shapes.

  办公菜单挂载到各自编辑器内，嵌入工作区和弹窗使用相同的图标库。流程图选区或文档变化时关闭对齐面板，防止误改其他图形。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Use EditorToolDialog for editing tasks on desktop and touch screens. Presentation tools open from the bottom on narrow screens. Both adapters support keeping the document interactive for non-modal tasks.

  桌面和触屏的工具弹窗统一使用 EditorToolDialog。窄屏上的演示文稿工具从底部打开。两端均支持非模态任务，方便操作文档。

- Use the shared signature review list in Vue and React, including the overview, previous and next controls, one expanded report and slots for the host's evidence.

  Vue 和 React 共用签名核查列表，提供验签总览、上一项和下一项、单项展开及宿主证据展示。

- Editors can reuse the workspace translator, graph editing dialog and assistant controls. The React workspace retains a conversation when its panel is hidden and keeps document actions available after the first message.

  编辑器可以复用工作区翻译、图形编辑对话框和助手控件。React 工作区收起助手时保留会话，发送第一条消息后仍能使用文档操作。

- Embedded data views use the host language and the same compact dialog layout in Vue and React. In a text diagram, Escape closes source search without discarding the draft. Closing or replacing a React graphic editor releases its document selection once.

  嵌入的多维表格沿用宿主语言，Vue 与 React 共用窄屏弹窗布局。编辑文本绘图时，按 Esc 可关闭源码搜索并保留草稿。关闭或切换 React 图形编辑器时，原文档选区只释放一次。

- On phones the font hub opens as a bottom sheet. Configure or add sources inside the Font sources tab on all screen sizes. Classic also opens file results in a bottom sheet on phones. Font sources now offer only connection formats supported by the host. Both editors confirm removal, validate required settings and mask secrets in the same font workspace. React keeps failed edits available for retry and restores focus when settings close.

  手机端字体中心从底部展开。桌面和手机都在“字体源”页内添加和配置来源，不再叠加弹窗。Classic 的文件操作结果也会在手机底部展开。字体中心只提供宿主支持的接入方式。两个框架都在同一布局中确认移除、校验必填设置并遮罩密钥。React 保存失败后保留输入以便重试，关闭设置后焦点返回原入口。

- Keep diagram drafts editable after a save conflict in Vue and React. Mind maps restore the selected topics or annotation, including multiple visible topics through the optional selectTopics method. Both adapters use the same preview upload and revision checks for mind maps, flowcharts and whiteboards.

  Vue 和 React 嵌入式图形保存发生冲突时，草稿仍可继续编辑。思维导图会恢复选中的主题或标注，宿主也可通过可选的 selectTopics 方法同时选中多个可见主题。两套框架在思维导图、流程图和白板上共用预览上传和版本校验。

- Selecting a column by clicking or tapping its handle now skips headings shared with other columns. Copying, clearing or formatting the selected cells leaves neighboring columns and shared headings intact.

  点击或轻触列选择条时，会跳过与其他列共用的合并标题。复制、清空和设置单元格格式都只作用于选中格，保留相邻列和共享标题。

- Vue and React now share activity filters, grouped changes, inline comparisons and live updates. Markdown can locate a change in the current document and explain when the original text moved or was deleted. A viewer change discards pending pages and unsubscribes from unrestricted events.

  Vue 和 React 现已共用活动筛选、分组、行内对比与实时更新逻辑。Markdown 可在当前文档中定位改动，并在原文移动或删除时提供说明。切换查看者时会丢弃旧分页结果，并取消订阅未经筛选的事件。

- Markdown version history now uses the same paged list, optional snapshot names, read-only preview, comparison, copy and restore actions in Vue and React. Embedded React documents follow their content height. Restoration rejects mismatched records and keeps edits made while the recovery copy was being saved.

  Vue 和 React 的 Markdown 版本历史现已共用分页列表，支持选填版本名称、只读预览、对比、复制与恢复。React 嵌入的文档按内容撑开高度。恢复时会核对版本归属，并保留写入恢复副本期间新增的编辑。

- Opening an editor dialog from a closing mobile menu preserves the trigger's focus handoff. After confirming or dismissing the dialog, editor shortcuts keep working.

  从手机菜单进入二级对话框时保留触发器的焦点恢复流程。确认或取消后可继续使用编辑器快捷键。

- Add find and replace to the mind map editor. Ctrl/⌘+F opens a floating bar over the canvas that searches topic text by default, with checkboxes for labels, notes, links, relationship text and summary or boundary titles, match case, whole word and the selected branch. Enter and Shift+Enter step through matches, which open folded branches only while the bar is open and never mark the map changed; replace all is one undo step and reports skipped values. The outline search uses the same matching, and the shared search panel accepts extra product options.

  为思维导图编辑器加入查找替换。Ctrl/⌘+F 在画布右上角打开浮动查找栏，默认只查主题文字，可勾选标签、备注、链接、关联线文字和概要与外框标题，支持区分大小写、全字匹配和仅在选中分支。Enter 与 Shift+Enter 在匹配间跳转，折叠分支只在查找栏打开期间临时展开，不会把导图标为已修改；全部替换是一步撤销，并说明跳过的内容。大纲搜索使用同一套匹配规则，公共查找面板支持产品自带的额外选项。

- Use the same shape previews, color menu focus behavior and model settings in both editors. React Classic now supports reopening, editing and removing phonetic guides and East Asian text layouts, plus table styles, border settings and AutoFit. Markdown version dialogs report busy state consistently.

  两端共用形状预览、颜色菜单焦点处理和模型设置。React Classic 支持回填、编辑及移除拼音指南与中文排版，补齐表格样式、边框设置和自动调整。Markdown 版本对话框同步显示忙碌状态。

- React OFD workspaces can now import forms in batches, manage document and hospital templates, and preview printed samples. Vue and React share the template workflows, link fields and context card behavior. React also exposes the font catalog controls, restores keyboard focus when switching dialogs and keeps Vue out of the Classic DOCX file service and Word Pro React declarations.

  React OFD 工作区支持批量导入表单、管理文档和院级模板、预览打印样张。Vue 和 React 共用模板流程、链接字段和上下文卡片交互。React 还开放了字体库页签和结果区组件，修复了切换弹窗时焦点丢失的问题。Classic 的 DOCX 文件服务和 Word Pro 的 React 类型声明已移除对 Vue 的依赖。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- React OFD now lets you drag, move, copy, format and insert body blocks through the same commands as Vue. The active document owns clipboard input and releases a pending drag when the editor closes.

  React OFD 通过与 Vue 共用的命令支持正文块拖放、移动、复制、格式调整和插入。粘贴由当前文档处理，关闭编辑器时会清理未结束的拖动。

- React can edit text in imported OFD drawings, insert blocks with slash commands and drop saved signature artwork as ordinary pictures. Vue and React now share draft history and slash filtering. Portalled dialogs and pickers keep the active paragraph or cell while editing.

  React 支持接管外部 OFD 的图文、用斜杠插入内容、将已保存的签名外观拖入页面作为普通图片。Vue 与 React 共用草稿历史和斜杠筛选。操作弹窗与选择器时，保留正在编辑的段落或单元格。

- Use shared page layout controls, including paper settings, margin editing and watermarks, in both OFD editors. Keep the compact toolbar aligned when the available width changes.

  两端 OFD 编辑器共用纸张设置、页边距和水印等页面工具，窄屏下的工具栏会随可用宽度调整。

- Keep the document title and primary file actions within reach on phones. Format selected OFD text in the bottom bar without a second floating toolbar. Keep the evaluation link clear of the controls and restore touch access to typing, read-only mode and zoom on WebKit.

  手机上保留文档名，优先显示常用文件操作。选中 OFD 文字后可在底栏设置格式，取消重复的浮动工具栏。开发版链接避开操作区，修复 WebKit 触摸返回键盘、切换只读和缩放按钮失效的问题。

- Use the same document properties form in both editors and preserve local drafts when the properties change in another panel.

  两端共用文档属性表单样式。在其他面板修改属性后保留当前草稿，提示重新加载。

- Use the shared inspector, mobile tool dialog and body typography for OFD panels. Preserve the page area when opening review and stamp tools on small screens.

  OFD 面板统一使用检查器、移动工具面板和正文字体。窄屏打开审阅和盖章工具时保留页面空间。

- Preview OFD paragraph styles with the same type sizes, emphasis and mixed-format state in both toolbars. The workspace header now uses the same spacing.

  两端工具栏按同一字号和字重预览 OFD 段落样式，混合格式提示和工作区顶栏间距也保持一致。

- Select and edit OFD table rows and columns in React with the same resize handles, contextual toolbar, borders, styles and cell settings as in Vue. Both workspaces now keep menus above the table and wait for matching row and column geometry when undo restores a selection.

  React 支持在 OFD 表格中选择行列，使用与 Vue 共用的调整手柄、选区工具栏、边框、样式和单元格设置。两端的菜单都显示在表格上方，撤销恢复选区时会等对应行列的坐标就绪后再绘制。

- Vue and React OFD editors now share font choices, color targets, line spacing, named paragraph styles, ruler interactions and status information. React users can check fonts, compare replacement pages and adjust tab stops. Office ribbons can also expose contextual tabs from the active editor.

  Vue 与 React 的 OFD 编辑器共用字体选项、颜色目标、行距、命名段落样式、标尺交互和状态信息。React 版支持缺字检查、字体替换前后预览和制表位调整。办公编辑器功能区可根据编辑状态显示上下文选项卡。

- Office editors can share the host's responsive layout observer between the toolbar, header and editing surface. OFD toolbar focus now stays inside the editing flow.

  办公编辑器的工具栏、顶栏和编辑区域可共用宿主的响应式布局判断。OFD 在工具栏操作时会保留编辑区焦点。

- Office hosts can supply product-specific accessible names for document titles, opening, downloading and the active toolbar.

  办公编辑器宿主可为标题、打开、下载和当前工具栏指定对应产品的无障碍名称。

- Office file controls can now inspect a local file in place before the editor decides whether to replace the current document. The inspection callback receives the selected file and its menu command.

  办公编辑器可以先在原页面查看本地文件，等用户决定进入编辑时再确认是否替换当前文档。检查回调会收到文件及对应的菜单操作。

- Office workspaces can display contextual tabs after core tasks, use product layout classes and share the PDF header on phones. A product toolbar with its own history controls no longer gets a second undo and redo group.

  办公编辑器可在常规任务之后显示上下文选项卡，复用产品布局和手机 PDF 顶栏。已提供历史操作的工具栏不会再重复显示撤销与重做。

- React Office file menus now open a picked file in the same task and check the latest unsaved edits before replacing a document. Hosts can keep their format-specific open actions and save shortcuts.

  React 办公编辑器文件菜单在同一任务中完成选取和打开，替换文档前会再次检查未保存的修改。宿主可沿用各文件格式的打开操作和保存快捷键。

- React workspace headers support the compact spreadsheet layout, keeping the document menu, title and assistant in their intended positions on phones.

  React 工作区顶栏支持电子表格的紧凑布局，手机端的文件菜单、标题和助手按钮保持各自的操作空间。

- Every panel of the Page tab says what it applies to in the same place and the same words: a first row "Apply to" with This section and Whole document. It is left out when the document has one section. Page borders can now be applied to the whole document, and a border color takes effect as soon as it is picked. On phones the panels fill the width of the bottom sheet. `EditorUIDocumentGrid` accepts a panel without `scopes`.

  “页面”页签的各个面板统一写明应用范围：最上面一行“应用到”，选本节或整篇文档；文档只有一节时不显示。页面边框可以应用到整篇文档，边框颜色选中即生效。手机上各面板铺满底部面板的宽度。`EditorUIDocumentGrid` 可以不传 `scopes`。

- Edit original PDF text, adjust paragraph boundaries and recognize scanned pages in React. Both workspaces use the same text bindings, revision checks, OCR results, file storage and page controls. Local file pickers respect cancellation and signed documents retain their review restrictions.

  React 支持修改 PDF 原文、调整段落边界和识别扫描页。两端共用原文绑定、修订校验、识别结果、文件保存和翻页控件。取消本地文件选择会保留当前文档，已签名文档遵守原有批注权限。

- Drag on the PDF page to insert text, images or a shape with a live preview. Both workspaces share the gesture, text sizing and shape geometry. React keeps keyboard undo available after submitting text and checks for a pending draft before replacing a file.

  在 PDF 纸面拖出区域即可插入文字、图片或形状并查看预览。两端共用放置手势、文字尺寸和形状几何。React 提交文字后可用键盘撤销，替换文件前会检查尚未提交的草稿。

- Use the same file menu and bookmark commands in the Vue and React PDF editors. React supports print settings, file exports, attachments, metadata and page actions. OFD font subsetting loads the packaged resource first in standalone builds.

  Vue 与 React PDF 编辑器共用文件菜单和书签命令。React 支持打印设置、文件导出、附件、文档属性和页面操作。独立构建中，OFD 字体子集优先读取随包资源。

- React presentations can open a host-provided file or a blank deck, hand imports back to an embedding app and use the same save and session callbacks as Vue. Both editors now skip autosave during loading and gestures, avoid duplicate writes after manual saves and store edits made during a slow save.

  React 演示文稿支持从宿主加载文件、打开空白文稿和将导入文件交给宿主，保存与会话回调和 Vue 一致。两端在加载和拖动过程中跳过自动保存，手动保存后避免重复写入，保存较慢时会继续保存后续编辑。

- Register presentation panels in React with the same panel contract as Vue. Both editors preserve the open panel and draft when switching between side, wide and full-page layouts, and release each panel once when its document closes.

  演示文稿的 React 编辑器现可按 Vue 相同的接口注册面板。两端在侧栏、宽栏与全页布局间切换时都会保留已打开的面板和草稿，关闭文档时只释放一次面板。

- Presentation hosts share note editing, font choices and ribbon actions. React uses the same tablet breakpoint, mobile license positioning and localized command labels as Vue.

  演示文稿共用备注编辑、字体选项和功能区命令。React 与 Vue 使用相同的平板断点、手机许可位置和本地化命令名称。

- Vue and React share slide show playback and presenter controls. React supports custom shows, timing rehearsals, a separate presenter window, and localized menus on desktop and mobile.

  Vue 和 React 共用放映播放逻辑和演讲者控制。React 支持自定义放映、排练计时、独立演讲者窗口和桌面及手机端的中英文菜单。

- Use the shared editor controls in React for object selection, table gestures, search, file menus, page settings, signature and seal appearances, and font management. Classic now shares its icon catalog across frameworks. Import `@quirekit/editor-ui-react/styles.css` after the base UI stylesheet for editor controls.

  React 新增对象选框、表格手势、查找、文件菜单、页面设置、签名与印章图样和字体管理等编辑器控件。Classic 在两个框架中共用图标目录。使用编辑器控件时，请在基础组件样式之后引入 `@quirekit/editor-ui-react/styles.css`。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- The React inspector accepts a custom class. The signing pane and its placement controls now use the same layout, slots and actions as Vue.

  React 属性面板支持传入类名。签署面板、章位列表与放置控件统一使用 Vue 端已有的布局、插槽和操作。

- Import the Classic Pro, Classic AI and Markdown AI integrations from packages ending in `-react`. Existing `/react` imports still work. Classic Pro uses the new `@quirekit/classic-docx-react` field form. The React packages also expose a shared option field, media and table types, and a theme option for the template gallery.

  Classic Pro、Classic AI 和 Markdown AI 可从以 `-react` 结尾的包接入，原有 `/react` 路径继续可用。Classic Pro 改用 `@quirekit/classic-docx-react` 的域表单。React 包还提供共享选项字段、媒体和表格类型，模板库可单独指定主题。

- The Home, Insert, Page and View tabs of the Classic editor show their common tools in one row and keep the rest in a labelled "More" menu, in the same order in Vue and React. Contents, captions, bookmarks and notes share a References menu, page and section breaks share a Breaks menu, paper orientation and size share one panel, and invisible characters, hidden text, bookmarks and field shading share Show marks. Edit note and Return to reference are in the context menu, and Document properties is in the ☰ menu. Font scope, superscript, subscript, text background color and distributed alignment stand in the Home row beside a narrower font box. On a narrower window the less used tools move into "More" first and the others follow from right to left; the ribbon no longer scrolls sideways, and the `shell.ribbonOverflow` option is removed. Watermark, paragraph shading and the note commands have their own icons. Plugin buttons stay beside "More" by default or go straight into it with `collapse: "always"`; `addRibbonLayouts` sets the order of a tab, and its `collapseFirst` lists what leaves the row first. The Toolbar component gains `overflow="menu"` and `collapse: "first"`.

  Classic 编辑器的开始、插入、页面、视图四个页签把常用工具放在一行，其余收进带文字的“更多”菜单，Vue 与 React 次序一致。目录、题注、书签和注释合成“引用”，分页符和分节符合成“分页”，纸张方向和大小在同一个面板，不可见字符、隐藏文字、书签和域底纹合成“显示标记”。“编辑注释”“返回引用”在右键菜单，“文档属性”在 ☰ 菜单。“开始”平铺字体应用到、上标、下标、文字背景色和分散对齐，字体框改窄。窗口变窄时较少用的几项先收进“更多”，其余从右往左收，工具栏不再左右滚动，`shell.ribbonOverflow` 选项已删除。水印、段落底纹和注释命令有了各自的图标。插件按钮默认放在“更多”旁边，也可用 `collapse: "always"` 直接放进去；`addRibbonLayouts` 可设定页签次序，其中 `collapseFirst` 写明哪些先收。Toolbar 组件新增 `overflow="menu"` 和 `collapse: "first"`。

- Use the same seal library cards and menus in both frameworks, including host actions that share a name with built-in actions.

  Vue 与 React 使用相同的签名和印章卡片、操作菜单，宿主扩展与内置操作同名时也能正确区分。

- Share seal library writes across frameworks. Retry failed saves without creating a second item or overwriting a more recent edit.

  两端共用印章库写入逻辑。保存失败后重试会保留原条目，避免重复创建或覆盖较新的修改。

- A Format shape panel sets a shape's or text box's fill, outline and shadow. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, patterns, outline width, dash, compound type and transparency, and the shadow's color, blur, distance and angle. All eleven standard dashes are kept when a document is saved, and drawn with the standard lengths.

  新增“形状格式”面板，可以设置形状和文本框的填充、轮廓和阴影。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，图案，轮廓的粗细、线型、复合类型和透明度，阴影的颜色、模糊、距离和角度。标准的 11 种线型保存后不再变成别的线型，虚线长度按标准绘制。

- Keep Classic history when switching renderers and use the same chart data editor, table positioning choices, review layout and block drag feedback in Vue and React. Keep the same review card mounted while typing into an inserted table, and apply decisions to all current members of the change. Restore OFD text editing, preserve fonts when updating annotations, return to the active PDF page after cancelling an edit, and follow spreadsheet formula references across multiple cells. Existing imports and plugin registrations continue to work.

  Classic 切换渲染方式时保留编辑历史。Vue 与 React 共用图表数据编辑、表格定位选项、审阅布局和块拖动反馈。在带修订的新表格里连续输入会保留同一张审阅卡片，接受和拒绝时处理组内全部改动。OFD 可重新接管文字，更新批注时保留字体。PDF 取消编辑后回到当前页，电子表格可以逐级追踪公式引用。原有导入路径和插件注册方式继续可用。

- Vue and React now apply the same editing rules for read-only search, comments, authorization, document fields, page orientation, diagram playback and Markdown insertion. OFD indent controls work in React. Both hosts share guards for PDF text movement, slide history and transitions, worksheet visibility, pivot fields and print settings. Existing imports and plugin entry points remain available.

  Vue 和 React 统一了只读查找、评论、授权、文档域、页面方向、流程图播放和 Markdown 插入规则。修复 React 版 OFD 缩进按钮不生效的问题。两端共用 PDF 文字移动、幻灯片历史与切换、工作表可见性、透视表字段和打印设置的操作条件。保留原有导入路径与插件入口。

- Use the same file detection for Word imports in Vue and React, including legacy DOC files with a DOCX extension when a conversion worker is supplied. React workspaces gain shared toolbar commands and plugin contributions, a Classic outline and document status, and additional spreadsheet, presentation, PDF, OFD, Markdown and diagram controls.

  Vue 和 React 共用 Word 文件识别逻辑，接入转换 Worker 后也能打开误用 DOCX 后缀的旧版 DOC。React 工作区支持共享工具栏命令和插件扩展，补充了 Classic 大纲与文档状态，以及表格、演示、PDF、OFD、Markdown 和图形编辑工具。

- Use the same text diagram controller, source editor and styles in Vue and React. Share Word file filters, block formatting and insertion commands, table actions, whiteboard file handling, and spreadsheet structure and view controls. React also uses the product icons for slide actions and OFD formatting. Import `@quirekit/text-diagram-editor-react/styles.css` when embedding the diagram editor.

  Vue 和 React 复用同一套文本绘图控制器、源码编辑器和样式。两端共享 Word 文件筛选、块格式和插入命令、块表格操作、白板文件处理、电子表格行列与视图工具。React 的演示文稿操作与 OFD 格式工具也使用统一图标。嵌入 React 文本绘图时请引入 `@quirekit/text-diagram-editor-react/styles.css`。

- Use the same font catalog, signature and seal drafts, anchored overlay positioning and formula controls in Vue and React. The React font picker loads remote fonts on demand and supports managing custom sources.

  Vue 和 React 复用字体目录、签名与印章草稿、浮层定位及公式控件。React 字体选择器支持按需加载远程字体和管理自定义字体源。

- Share flowchart image drafts and guard replacements against stale selections in Vue and React. React can apply the current crop directly and presents diagram errors in the active workspace.

  流程图的 Vue 与 React 版本共用图片草稿，选区变化后不会误替换其他图片。React 可在裁剪中直接应用当前区域，流程图和思维导图的错误提示显示在对应工作区内。

- Classic shares font target and size commands across frameworks. The font library now uses the same localized labels, tab order, live counts and preview settings in Vue and React.

  Classic 在两个框架中共用字体目标和字号命令。Vue 与 React 的字体库统一了中英文文案、页签顺序、实时数量和预览设置。

- Share Office header icons and style names across Vue and React. Workbook hosts can supply quick file commands with the same labels, loading and access states as the file menu. Dashboard sheets hide cell tools until a worksheet is active again.

  Vue 与 React 共用办公编辑器顶栏的图标和样式名称。表格宿主可传入与文件菜单一致的快捷操作名称、加载和权限状态。仪表盘会收起单元格工具，切回工作表时恢复。

- The React PDF workspace can use the same reading assistant, page editing commands and image export settings as Vue. Hosts can supply their own reading service and keep page actions available on narrow screens.

  React PDF 工作区与 Vue 共用阅读助手、页面编辑命令和图片导出设置。接入方可以配置阅读服务，窄屏下也能使用页面操作。

- Use the same scrolling result list, match settings and keyboard navigation in Vue and React. Large searches only request snippets for the visible rows and a small buffer.

  Vue 与 React 使用相同的滚动结果列表、匹配选项和键盘导航。大量匹配时只读取可见区域和少量缓冲行的摘要。

- Use the same underline gallery, line spacing choices and mobile split-button behavior in both frameworks. Touch controls preserve their primary action when opening a menu.

  两个框架使用相同的下划线样式预览、行距选项和手机分组按钮规则。触屏展开菜单时仍可使用按钮的主操作。

- Spreadsheet comments now share thread actions and cell navigation across Vue and React. The compact ribbon uses the same actions, layout and expansion behavior on touch screens.

  Vue 与 React 表格共用评论操作与单元格定位。紧凑工具栏在触屏上使用相同的按钮、布局和展开方式。

- The React spreadsheet now previews the same twelve number format categories as Vue and accepts custom codes, currency symbols and negative number styles. Both editors use the visible selection for number formats and indentation, and apply indentation and alignment together in one undo step. On phones they share the same toolbar menus while color and column pickers keep their bottom sheets.

  React 电子表格与 Vue 共用十二类数字格式预览，支持自定义格式代码、货币符号和负数样式。两端都按选区中的可见单元格设置数字格式和缩进，缩进与水平对齐可以一起应用、一次撤销。手机工具栏菜单遵循同一布局，颜色与列类型仍从底部弹出。

- Double-clicking the React spreadsheet Format Painter now keeps it active for multiple selections. Both spreadsheet toolbars dispatch cell edits, fill, alignment, and filtering through the same workbook actions and reopen existing advanced filters in the correct dialog.

  React 电子表格双击格式刷后可以连续刷格式。两端的工具栏共用单元格编辑、填充、对齐和筛选命令，再次打开已有的高级筛选会进入对应设置。

- Use the same search options, replacement review and print drafts in both spreadsheet editors. React can open workbook commands before a cell is selected, navigate search results, edit first and even page headers and footers, and adjust page breaks in the print preview.

  两端表格共用查找选项、替换预览和打印草稿。React 无须先选单元格即可打开工作簿操作，支持定位查找结果、编辑首页和偶数页的独立页眉页脚，并可在预览中调整分页线。

- React spreadsheets show one pair of undo and redo buttons even when commands are grouped. The formula bar now uses the same multiline input and localized labels as Vue.

  React 电子表格在命令分组后只显示一组撤销和重做按钮。公式栏和 Vue 使用相同的多行输入框和本地化标签。

- Color toolbar controls now expose a mixed selection, a separate tooltip for the repeat action and the owning editor’s popup attributes and portal target.

  颜色工具可表示混合选区，为重复应用颜色提供独立提示，并沿用编辑器指定的弹层属性和挂载位置。

- Bottom sheets on phones say what leaving does: Done when changes already apply, Cancel when nothing has been written yet. Apply now sits beside Cancel at the bottom of the sheet. Toolbar entries can declare `dismissal`, and custom panels place their own confirming buttons with `QuireToolbarSheetActions`. `externalCancel` on the React document grid panel is removed.

  手机底部面板的按钮说明离开后会怎样：改动点了就生效时显示“完成”，还没有写入时显示“取消”；“应用”与“取消”并排放在面板底部。工具栏条目可用 `dismissal` 声明，自定义面板用 `QuireToolbarSheetActions` 放置确认按钮。React 文档网格面板的 `externalCancel` 已移除。

- WordArt fill, outline and shadow are set in the Text panel. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, outline width, dash and transparency, and the shadow's color, blur, distance and angle. Rectangular and path gradients are drawn as such instead of as radial ones.

  艺术字的填充、轮廓和阴影在“文本”面板设置。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，轮廓的粗细、线型和透明度，阴影的颜色、模糊、距离和角度。矩形和路径渐变按各自的样子绘制，不再画成径向渐变。

- Use the same Classic context menu layout for Vue and React. React can update or delete a table of contents, change wrapping, outlines and effects on the floating shape toolbar, rotate drawings and open table formulas from the selected object. Both frameworks offer Size under Layout on the floating toolbar, replacing the separate Shape format tab in React. Table actions retain their original target and ignore stale requests. Disabled commands show an explanation only when it adds information.

  Vue 和 React 共用 Classic 右键菜单的布局。React 支持从选中对象更新或删除目录、旋转图形和打开表格公式，可在形状浮动工具栏上调整环绕、轮廓和效果。两端都通过形状浮栏的“布局 → 大小”调整宽高，React 不再单列“形状格式”页签。表格操作始终指向原来的目标，目标失效后不执行。禁用的命令只在有额外说明时才显示第二行文字。

- Both UI adapters can now use the same product license status for the Developer Edition notice. A workspace follows changes to the application's key and stops listening on unmount.

  两个框架的工作区现在共用产品授权状态来显示开发版提示。工作区随应用授权变化自动更新，卸载时解除监听。

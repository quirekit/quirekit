# @quirekit/classic-editor-react

## 0.5.4

### Patch Changes

- Keep the Classic command bar in narrow desktop windows. The phone layout now starts at 768 px on touch devices and at 480 px with a mouse.

  Classic 在较窄的电脑窗口里保留顶部功能区。触屏设备在 768 像素及以下使用手机布局，用鼠标时在 480 像素及以下才使用。

- Embedded editors can show the host's own commands in their File menu: `embedded.fileItems` supplies the entries and `embedded.onFileSelect` receives the choice, so a page needs only one menu. The Vue PDF editor and the OFD editor accept `readOnly` for viewing only, the spreadsheet accepts `formulaBar: false`, and the AI chat accepts `startView: "composer"` to show only the message box before the first message.

  嵌入的编辑器可以在“文件”菜单里显示宿主自己的命令：`embedded.fileItems` 提供菜单项，`embedded.onFileSelect` 接收选择，页面只需一个菜单。Vue 版 PDF 编辑器和 OFD 编辑器支持 `readOnly`，只供查看；表格支持 `formulaBar: false`；AI 对话支持 `startView: "composer"`，第一条消息之前只显示输入框。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- The comment and revision panel beside the paper now stays open with the AI assistant and keeps its filters, selection and drafts when the assistant opens or closes. It is always 340 pixels wide; when the window is too narrow the workspace scrolls sideways, and choosing an item brings the panel into view. The narrow-window marker strip is removed. The outline can be resized by dragging its edge or with the arrow keys, double-click restores the default width, and the chosen width is remembered.

  纸张旁的批注与修订面板现在可以和 AI 助手同时打开，开关助手不会改变它的筛选、选中项和草稿。面板固定 340 像素宽，窗口不够宽时工作区横向滚动，点选条目会把面板滚入视野；窄窗口下的标记条已移除。大纲可以拖动边缘或用方向键调整宽度，双击恢复默认，所选宽度会被记住。

- Every document editor can hand its document name, opening, saving and interface language to the host page with `embedded`. Pass an object to leave out the header or the File menu, remove individual commands with `hiddenFileItems`, or place your own controls in the header with `start` and `end`.

  各文档编辑器可用 `embedded` 把文档名、打开、保存和界面语言交给宿主页面。传入对象时，可以隐藏顶栏或“文件”菜单，用 `hiddenFileItems` 移除单个命令，用 `start` 和 `end` 在顶栏放置自己的控件。

- Ordinary Word controls can share a tag with a parameter without changing its value when the document is reopened. When a link cannot be verified, the editor keeps the original text and explains how to link the control manually. Editable DOCX files retain extensions written by newer versions. Final copies keep ordinary controls and remove parameter metadata.

  重新打开 DOCX 时，与参数标签相同的普通 Word 控件不再改写参数值。遇到无法确认归属的控件时，编辑器保留原文并提示手动关联的方法。保存可填写文档时保留新版写入的扩展信息。导出定稿副本时保留普通控件，清除参数数据及其扩展信息。

- Insert a picture parameter from the Classic library. Set its maximum size in millimetres and choose whether to fit or crop the image. Select, replace or clear a picture in the document or panel. External forms can pass a file with `fillPicture` or use a registered media reference.

  Classic 参数库可插入图片，按毫米设置最大宽高，选择完整显示或裁剪铺满。在正文和面板都可选图、换图或清空。外部表单可通过 `fillPicture` 传文件，也可直接填写已登记的图片资源。

## 0.5.0

### Patch Changes

- A block that cannot be dropped where the pointer is says why on the drag preview, including when it is carried out of its own cell, text box or header.

  拖动的块放不到指针处时，拖动预览上写明原因，包括拖出所在的单元格、文本框或页眉页脚。

- React Classic now supports the same document block handles and keyboard menu as Vue. Drag blocks, change heading styles, move or insert content and undo changes. Both menus use the document’s style registry, bilingual insert search and selection rules for captions and comments. Opening a nested picker over the mouse pointer with the keyboard keeps its parent menus open.

  React Classic 支持与 Vue 相同的正文块手柄和快捷键菜单，可拖动块、切换标题样式、移动或插入内容并撤销操作。两端共用文档样式注册表、双语插入搜索，以及题注和批注的选区判断。用键盘打开多级选择器时，即使新面板盖住鼠标位置，父菜单也会保持打开。

- Use ClassicEditorPopupCard to place a field name, actions and an optional value picker in a Classic editor popup. The card shares layout and styling with the Vue component. EditorTaskDialog can hide the header close button while keeping Escape available.

  React 版可用 ClassicEditorPopupCard 在 Classic 编辑器浮窗中展示字段名称、操作和可选的值选择器。卡片与 Vue 版共用布局和样式。EditorTaskDialog 可隐藏标题栏关闭按钮，仍可按 Esc 关闭。

- React Classic hosts can mount a document panel with the active editor, page measurements, media and file actions. The shared document reader can inspect seals without loading a Vue view. The React package now declares its media and shared editor imports for standalone consumers.

  React Classic 可将当前编辑器、分页、媒体及文件操作交给文档面板。两端可共用公文印章读取逻辑，读取时无需加载 Vue 视图。React 包已补齐独立安装需要的媒体与共享编辑器依赖。

- Classic can now open password-protected DOCX files in both the Vue and React editors. A password dialog appears when opening; a wrong password can be retried, and cancelling, also while the password is being checked, keeps the current document. Saving or exporting keeps the original password, and File › Open password… sets a password on any document, replaces it, or removes it after a confirmation. Office 2007 Standard AES encryption now opens as well and is saved back with modern Agile encryption. Unsupported encryption, damaged encrypted files and oversized files each get their own message. The password and the decrypted content stay in this device's memory and are cleared when another document is opened or the editor closes. The React open-password dialog keeps its Cancel button available while checking.

  Classic 的 Vue 与 React 编辑器都能打开设置了打开密码的 DOCX。打开时弹出密码框，输错可以重新输入，取消（包括核对密码期间）会保留当前文档。保存或导出时沿用原密码；文件菜单“打开密码…”可以给任意文档设置、修改密码，确认后也可以删除密码。Office 2007 的 Standard AES 加密现在也能打开，保存时改用新版 Agile 加密。不支持的加密方式、损坏的加密文件和超出上限的文件分别给出不同提示。密码和解密后的内容只在本机内存中，打开其他文档或关闭编辑器时清除。React 版打开密码框在核对密码期间也可以点“取消”。

- Classic now prepares formula graphics, sizes and edit targets through one document session in Vue and React. React presets can mount document services even when the ribbon is hidden. Double-click a formula or press Enter on it to edit it or inspect its read-only notice.

  Classic 在 Vue 和 React 中共用公式图形、尺寸和编辑目标的管理逻辑。React 预设在隐藏功能区时也可以挂载文档服务。双击公式或在选中公式时按回车，可再次编辑或查看只读原因。

- View accepted, rejected or simplified changes on the same pages in React. The shared preview keeps editing tools inactive, preserves the reading position between views and restores the original document when you return.

  React 现在可以在原文档位置预览接受或拒绝修订后的结果，以及简洁标记。两端复用同一套只读预览，预览期间停用编辑工具，切换视图保留阅读位置，返回时恢复原文档。

- The mobile editing bar now binds keyboard handling to its workspace, so the controls can mount while the document view is being created or replaced.

  移动编辑栏通过工作区管理键盘焦点，创建或替换文档视图期间也可以挂载工具栏。

- The Classic Notes menu and panel now share footnote and endnote commands, numbering choices and navigation across Vue and React.

  Classic 的注释菜单和面板在 Vue 与 React 中共用脚注和尾注命令、编号选项及跳转操作。

- ClassicEditor and ClassicEditorWorkspace now accept a shared preset for document extensions, a native React ribbon and on-demand file operations. The default editor stays lightweight. Collapsed menus and split buttons respect the React toolbar’s bottom sheet setting. Page controls, browser fonts and embedded drawing previews can reuse the same editor UI helpers across frameworks.

  ClassicEditor 和 ClassicEditorWorkspace 可通过同一预设装配文档扩展、原生 React 功能区和按需加载的文件操作。默认编辑器继续使用轻量配置。React 工具栏折叠后的菜单和拆分按钮沿用底部弹出设置。两端可复用页面设置、浏览器字体和嵌入绘图预览的公共逻辑。

- React Classic presets can use the document’s section sizes and margins in both Canvas and SVG. The paper picker can disable custom dimensions separately so users can still choose a preset for the whole document.

  React Classic 预设可让 Canvas 和 SVG 按各节的纸张尺寸和页边距显示文档。纸张面板支持单独禁用自定义尺寸，选择整篇时仍能使用预设纸型。

- Classic shares its font loading, page layout, zoom and outline tracking between Vue and React. The React workspace keeps the review column aligned with the paper, uses the same touch editing tasks and shows symbol and rule choices from the shared models.

  Classic 在 Vue 和 React 间复用字体加载、页面布局、缩放与大纲跟随逻辑。React 工作区的修订栏跟随纸张定位，手机端复用编辑任务栏，符号和分隔线选项来自同一份数据。

- The React Word workspace now uses the same picture controls, positioning rules and selection targets as Vue. The picture toolbar adapts to narrow screens and keeps changes undoable.

  React 的 Word 工作区和 Vue 共用图片操作、定位规则和选区。图片工具栏适应窄屏，修改后可以撤销。

- Classic React presets can initialize local editor state before the host's `onReady` callback, including when the ribbon is hidden. This lets the Word preset prepare the reviewer before editing an imported document with change tracking enabled.

  Classic React 预设可以在宿主的 `onReady` 回调前准备本地会话，隐藏功能区时也生效。Word 预设通过这个入口准备审阅人，打开已开启修订的文档后即可继续编辑。

- Classic for React now supports Page Up and Page Down. The Word Pro preset keeps formatting when pasting external HTML and reports changes that could not be tracked. The optional Classic collaboration panel lets React users locate edits, compare and save versions, and confirm a restore. Vue and React share the panel styles and version services.

  React 版 Classic 支持上下翻页。Word Pro 预设粘贴外部 HTML 时保留格式，并提示未能跟踪的修订。React 可接入 Classic 协作面板，定位修改、保存和对比版本，并在确认后恢复。Vue 与 React 共用面板样式和版本服务。

- Classic React shares the editor’s public types with the DOM view, so TypeScript projects can import both without conflicting declarations for `Node.pmViewDesc`. Classic AI, DOCX and OFD now reference shared types directly, removing nine unnecessary direct dependencies across Classic AI and OFD. Existing imports continue to work.

  Classic React 与 DOM 视图复用编辑器的公开类型，避免 TypeScript 项目同时引入两者时出现 `Node.pmViewDesc` 声明冲突。Classic AI、DOCX 和 OFD 直接引用共享类型，Classic AI 和 OFD 合计移除了九项多余的直接依赖。已有导入方式保持不变。

- Use ClassicEditor for an embedded React ribbon or ClassicEditorWorkspace for document naming, local files and zoom. Both support paged Canvas and SVG editing, formatting, insertion and search. Import the Classic React stylesheet alongside UI and Editor UI. DOCX actions are available when a host supplies a converter. Vue and React share text command definitions and search rules.

  React 嵌入版 ClassicEditor 和带文档标题、本地文件菜单与缩放的 ClassicEditorWorkspace 共用分页编辑、文字格式、插入和查找替换功能。除 UI 和 Editor UI 样式外还需引入 Classic React 的样式。宿主提供转换器后可使用 DOCX 文件操作。Vue 与 React 共用文字命令定义和查找规则。

- Keep the standalone Classic ribbon and file menu consistent across Vue and React. Toolbar disclosures now use the same localized action names.

  统一 Classic 独立工作区的功能区和文件菜单，工具栏展开按钮使用相同的中英文名称。

- Classic now shares selection menu ordering, clipboard commands, search state and comment placement across Vue and React. React workspaces support the selection toolbar, keyboard and pointer context menus and anchored comment drafts. A pending paste or cut cannot overwrite a different selection.

  Classic 的 Vue 和 React 版本共用选区菜单顺序、剪贴板命令、查找状态和批注定位。React 工作区支持选区工具栏、键盘及鼠标右键菜单和随文批注草稿。等待剪贴板授权时切换选区，之前的粘贴或剪切操作会取消。

- Classic now accepts the same session plugins in Vue and React. Pass ordinary extensions, toolbar commands and lifecycle hooks through `plugins` when opening a document. Existing Vue plugins and React `toolbarPlugins` remain supported.

  Classic 的 Vue 和 React 版本可以共用会话插件。打开文档时通过 `plugins` 注册普通扩展、工具栏命令和生命周期回调。已有 Vue 插件及 React 的 `toolbarPlugins` 入口继续可用。

- Use the same font menu sizing, library error feedback and file status truncation in standalone React and Vue workspaces.

  独立接入 React 和 Vue 时，Classic 工作区使用相同的字体菜单尺寸、字体库错误提示和文件状态截断样式。

- Classic React now uses the same document font loader, source settings, availability diagnostics and recent choices as Vue. The font library stays mounted across renderer switches and honors the host's webFonts policy. A pending installation cannot apply a stale choice after its field is unmounted.

  React Classic 现在与 Vue 共享文档字体加载、字体源设置、字体可用性提示和最近使用记录。切换渲染方式时保留同一字体库，并遵循宿主的 webFonts 配置。字段卸载后，未完成的字体安装不会再把旧选择应用到文档。

- Classic exposes its default media repository for standalone hosts. React workspaces can now supply storage dialogs for Open, Save and Save as, using the same Word file services as local import and export.

  Classic 向独立宿主提供默认媒体仓库。React 工作区可为打开、保存和另存为接入存储对话框，与本地导入导出共用 Word 文件服务。

- The React Classic text inspector now shares the Vue selection model and commands for script-specific fonts, colors, underline, emphasis, WordArt, spacing and the character grid. Font pickers display mounted family labels and weight variants, and respect read-only fields.

  React Classic 文本面板与 Vue 共享选区状态和格式命令，支持分文字系统设置字体、颜色、下划线、着重号、艺术字、字符间距与字符网格。字体选择器显示已挂载字体的名称和字重，并遵循字段的只读状态。

- The mobile document assistant now opens above the paper and its development notice, so the model settings and return controls remain reachable.

  手机上的文档助手现在覆盖纸张及开发版标识，模型设置和返回按钮均可正常点击。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Classic now uses the same default extensions in Vue and React, including links. An instance can replace a built-in extension by name. Markdown applies the same defaults and plugin order in both hosts. Block, flowchart and mind map integrations can use the same session factories as the built-in editors. Existing imports continue to work.

  Vue 和 React 的 Classic 现在使用同一套默认扩展，包含链接。每个实例都可以按名称替换内置扩展。Markdown 在两端采用相同的默认值和插件顺序。接入块编辑器、流程图和思维导图时，可以直接复用成品编辑器的创建函数。原有导入路径继续可用。

- Fields can now be updated where Word users look for it: right-clicking a field selects it and offers Update Field, Lock or Unlock, Convert to Text and Delete; F9 updates the field at the caret or every field in the selection as one undo step; DATE and TIME fields show the current date and time when a document opens, without an undo step or unsaved change. The field dialog shows the current and updated result side by side with an Update button, Insert has a new Date and Time dialog that inserts plain text or, with Update automatically checked, a DATE or TIME field, and the References menu ends with Update All Fields.

  域现在可以在 Word 用户熟悉的地方更新：右键点域会先选中它，并提供更新域、锁定或解锁、转为普通文字和删除；F9 更新光标处的域或选区里全部的域，一次按键一步撤销；打开文档时 DATE 和 TIME 域显示当前日期和时间，不产生撤销步骤，也不算未保存。编辑域对话框把现在显示和更新后的结果并排放在一起并配“更新”按钮；插入页新增“日期和时间”对话框，默认插入普通文字，勾选“自动更新”时插入 DATE 或 TIME 域；“引用”菜单末尾加了“更新全部域”。

- React OFD workspaces can now import forms in batches, manage document and hospital templates, and preview printed samples. Vue and React share the template workflows, link fields and context card behavior. React also exposes the font catalog controls, restores keyboard focus when switching dialogs and keeps Vue out of the Classic DOCX file service and Word Pro React declarations.

  React OFD 工作区支持批量导入表单、管理文档和院级模板、预览打印样张。Vue 和 React 共用模板流程、链接字段和上下文卡片交互。React 还开放了字体库页签和结果区组件，修复了切换弹窗时焦点丢失的问题。Classic 的 DOCX 文件服务和 Word Pro 的 React 类型声明已移除对 Vue 的依赖。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Every command in the Classic editor now has an icon of its own, the same one in the toolbar, menus, floating bars and phone panels. Phonetic guide, enclosed characters, drop cap, AutoCorrect, paste as text, cell shading, page background, margins, document grid, page number, page borders, text box and content controls have new drawings; the paint bucket stays with text background, the ruler with the ruler and the translation sign with the interface language. Section breaks, table AutoFit, shape and proofing rows that stood beside rows with icons have one too. Context menu contributions accept `submenuIcon` for the row that opens a submenu.

  Classic 编辑器里每个命令都有自己的图标，工具栏、菜单、浮条和手机面板用同一个。拼音指南、带圈字符、首字下沉、自动更正、只保留文本、单元格底纹、页面背景、页边距、文档网格、页码、页面边框、文本框和内容控件换了新图形；油漆桶只表示文字背景色，直尺只表示标尺，翻译图标只表示界面语言。分节符、表格自动调整、图形和校对菜单里原来空着的几行也补上了图标。右键菜单扩展可用 `submenuIcon` 设定打开子菜单那一行的图标。

- Use the same Word field forms, paste diagnostics, JSON resources, review labels and PDF comparison in Vue and React. React projects can install these editors without Vue. Vue consumers of the UI entry should provide Vue and Ark UI Vue.

  Vue 和 React 共用 Word 域表单、粘贴诊断、JSON 资源处理、审阅标签和 PDF 对比。React 项目可独立安装编辑器。使用 Vue 组件入口时请提供 Vue 和 Ark UI Vue。

- Shortcuts read the same everywhere: `⌘⇧S` on a Mac, `Ctrl+Shift+S` elsewhere. `QuireKbd`, menus and tooltips share the rule, and `Mod` stands for the platform's command key. In Classic, alignment buttons and ⌘L / ⌘R now name and use the side of the page in right-to-left paragraphs too. Page background swatches have color names, the breaks menu says which group inserts a break and which changes where the current section starts, and "Distribute columns" and "Same as previous" are used throughout.

  快捷键写法统一：Mac 用 `⌘⇧S`，其他系统用 `Ctrl+Shift+S`；`QuireKbd`、菜单和提示共用同一规则，`Mod` 代表平台命令键。Classic 里从右到左的段落，对齐按钮和 ⌘L、⌘R 也按页面左右命名和生效。页面背景色块有了颜色名称，“分页”菜单写清哪组是插入分节符、哪组是修改本节起始位置，“平均分布各列”“与上一节相同”全部统一。

- Use the shared editor controls in React for object selection, table gestures, search, file menus, page settings, signature and seal appearances, and font management. Classic now shares its icon catalog across frameworks. Import `@quirekit/editor-ui-react/styles.css` after the base UI stylesheet for editor controls.

  React 新增对象选框、表格手势、查找、文件菜单、页面设置、签名与印章图样和字体管理等编辑器控件。Classic 在两个框架中共用图标目录。使用编辑器控件时，请在基础组件样式之后引入 `@quirekit/editor-ui-react/styles.css`。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- Import the Classic Pro, Classic AI and Markdown AI integrations from packages ending in `-react`. Existing `/react` imports still work. Classic Pro uses the new `@quirekit/classic-docx-react` field form. The React packages also expose a shared option field, media and table types, and a theme option for the template gallery.

  Classic Pro、Classic AI 和 Markdown AI 可从以 `-react` 结尾的包接入，原有 `/react` 路径继续可用。Classic Pro 改用 `@quirekit/classic-docx-react` 的域表单。React 包还提供共享选项字段、媒体和表格类型，模板库可单独指定主题。

- The React review margin draws the lines between tracked changes and their cards, and highlights them for the selected or pointed change, as the Vue editor does. After a page setting or another toolbar popup changes the document, typing and undo go back to the document.

  React 审阅栏的页边卡片画出与正文修订之间的连线，选中或指向某条修订时突出对应连线，与 Vue 版一致。在页面设置等工具栏弹层里改动文档后，焦点回到正文，可以直接输入和撤销。

- Typing and scrolling stay quick in documents with many comments and revisions while the review panel is open. Only cards near the window are mounted, and an edit updates only the cards whose text changed. In the list, items on one page follow document order, the same order as the arrow keys and the Previous and Next buttons. Cards for text boxes, notes and table rows that go on overleaf appear in their final place instead of shifting after a scroll or jump.

  批注和修订很多时，开着审阅栏打字和滚动更流畅。只挂载窗口附近的卡片，编辑后只更新内容有变化的卡片。列表里同一页的条目按文档顺序排列，与方向键和上一条、下一条的顺序一致。滚动或跳转后，文本框、脚注和跨页表格行的卡片直接出现在最终位置，不再先出现再挪动。

- The Home, Insert, Page and View tabs of the Classic editor show their common tools in one row and keep the rest in a labelled "More" menu, in the same order in Vue and React. Contents, captions, bookmarks and notes share a References menu, page and section breaks share a Breaks menu, paper orientation and size share one panel, and invisible characters, hidden text, bookmarks and field shading share Show marks. Edit note and Return to reference are in the context menu, and Document properties is in the ☰ menu. Font scope, superscript, subscript, text background color and distributed alignment stand in the Home row beside a narrower font box. On a narrower window the less used tools move into "More" first and the others follow from right to left; the ribbon no longer scrolls sideways, and the `shell.ribbonOverflow` option is removed. Watermark, paragraph shading and the note commands have their own icons. Plugin buttons stay beside "More" by default or go straight into it with `collapse: "always"`; `addRibbonLayouts` sets the order of a tab, and its `collapseFirst` lists what leaves the row first. The Toolbar component gains `overflow="menu"` and `collapse: "first"`.

  Classic 编辑器的开始、插入、页面、视图四个页签把常用工具放在一行，其余收进带文字的“更多”菜单，Vue 与 React 次序一致。目录、题注、书签和注释合成“引用”，分页符和分节符合成“分页”，纸张方向和大小在同一个面板，不可见字符、隐藏文字、书签和域底纹合成“显示标记”。“编辑注释”“返回引用”在右键菜单，“文档属性”在 ☰ 菜单。“开始”平铺字体应用到、上标、下标、文字背景色和分散对齐，字体框改窄。窗口变窄时较少用的几项先收进“更多”，其余从右往左收，工具栏不再左右滚动，`shell.ribbonOverflow` 选项已删除。水印、段落底纹和注释命令有了各自的图标。插件按钮默认放在“更多”旁边，也可用 `collapse: "always"` 直接放进去；`addRibbonLayouts` 可设定页签次序，其中 `collapseFirst` 写明哪些先收。Toolbar 组件新增 `overflow="menu"` 和 `collapse: "first"`。

- Keep Classic history when switching renderers and use the same chart data editor, table positioning choices, review layout and block drag feedback in Vue and React. Keep the same review card mounted while typing into an inserted table, and apply decisions to all current members of the change. Restore OFD text editing, preserve fonts when updating annotations, return to the active PDF page after cancelling an edit, and follow spreadsheet formula references across multiple cells. Existing imports and plugin registrations continue to work.

  Classic 切换渲染方式时保留编辑历史。Vue 与 React 共用图表数据编辑、表格定位选项、审阅布局和块拖动反馈。在带修订的新表格里连续输入会保留同一张审阅卡片，接受和拒绝时处理组内全部改动。OFD 可重新接管文字，更新批注时保留字体。PDF 取消编辑后回到当前页，电子表格可以逐级追踪公式引用。原有导入路径和插件注册方式继续可用。

- Use the same file detection for Word imports in Vue and React, including legacy DOC files with a DOCX extension when a conversion worker is supplied. React workspaces gain shared toolbar commands and plugin contributions, a Classic outline and document status, and additional spreadsheet, presentation, PDF, OFD, Markdown and diagram controls.

  Vue 和 React 共用 Word 文件识别逻辑，接入转换 Worker 后也能打开误用 DOCX 后缀的旧版 DOC。React 工作区支持共享工具栏命令和插件扩展，补充了 Classic 大纲与文档状态，以及表格、演示、PDF、OFD、Markdown 和图形编辑工具。

- Use the same text diagram controller, source editor and styles in Vue and React. Share Word file filters, block formatting and insertion commands, table actions, whiteboard file handling, and spreadsheet structure and view controls. React also uses the product icons for slide actions and OFD formatting. Import `@quirekit/text-diagram-editor-react/styles.css` when embedding the diagram editor.

  Vue 和 React 复用同一套文本绘图控制器、源码编辑器和样式。两端共享 Word 文件筛选、块格式和插入命令、块表格操作、白板文件处理、电子表格行列与视图工具。React 的演示文稿操作与 OFD 格式工具也使用统一图标。嵌入 React 文本绘图时请引入 `@quirekit/text-diagram-editor-react/styles.css`。

- Keep imported Word hyperlinks in the document's theme color in Classic and OFD. Vue, React and headless document conversion share the same text formatting extensions.

  Classic 和 OFD 保留导入 Word 超链接的文档主题色。Vue、React 与无界面文档转换共用同一份文字格式扩展清单。

- The status bar names what is selected: the number of table cells, a picture, or an object. The React editor now also counts selected characters.

  状态栏会说明选中了什么：几个单元格、图片或对象。React 版选中文字时也显示字数。

- Underline and emphasis in the Text panel take one line each. The underline line shows the current style and color, and opens the list of styles with the line color.

  “文本”面板的下划线和着重号各占一行。下划线一行显示当前线型和颜色，点开后选择线型和线条颜色。

- WordArt fill, outline and shadow are set in the Text panel. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, outline width, dash and transparency, and the shadow's color, blur, distance and angle. Rectangular and path gradients are drawn as such instead of as radial ones.

  艺术字的填充、轮廓和阴影在“文本”面板设置。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，轮廓的粗细、线型和透明度，阴影的颜色、模糊、距离和角度。矩形和路径渐变按各自的样子绘制，不再画成径向渐变。

- Insert and edit links in Classic using the same address, bookmark and heading choices in React and Vue. Open the link dialog with the keyboard and edit or remove the selected link from its context card.

  Classic 的 React 和 Vue 版本共用网址、书签和标题选项。可以用快捷键打开链接窗口，在浮卡中编辑或移除选中的链接。

- Use the same Classic context menu layout for Vue and React. React can update or delete a table of contents, change wrapping, outlines and effects on the floating shape toolbar, rotate drawings and open table formulas from the selected object. Both frameworks offer Size under Layout on the floating toolbar, replacing the separate Shape format tab in React. Table actions retain their original target and ignore stale requests. Disabled commands show an explanation only when it adds information.

  Vue 和 React 共用 Classic 右键菜单的布局。React 支持从选中对象更新或删除目录、旋转图形和打开表格公式，可在形状浮动工具栏上调整环绕、轮廓和效果。两端都通过形状浮栏的“布局 → 大小”调整宽高，React 不再单列“形状格式”页签。表格操作始终指向原来的目标，目标失效后不执行。禁用的命令只在有额外说明时才显示第二行文字。

- Classic now shares table handles, cell alignment menus, section start options and East Asian paragraph settings across Vue and React. Table actions follow the row or column under the pointer and ignore stale targets.

  Classic 的 Vue 与 React 版本共用表格手柄、单元格对齐菜单、分节起始位置和段落中文排版设置。表格操作按指针所在行列执行，目标失效后不再修改文档。

- Vue and React share formula search and matrix insertion, video previews, official document fields, bookmarks, workbook proofing, print and export settings, and OFD phonetic guides and sorting. Both editors keep video replacements bound to the original object while its poster loads. React now supports direct PDF form entry, workbook image watermarks, and previewing the fields and records of a multi-view table before download.

  Vue 和 React 共用公式搜索和矩阵插入、视频预览、公文要素、书签、工作簿校对、打印与导出设置，以及 OFD 拼音指南和多关键字排序。加载封面期间，即使视频位置变化，两端也只替换原视频。React 支持在 PDF 页面直接填表、为工作表导出的图片添加水印，并在下载多维表格前预览字段和记录。

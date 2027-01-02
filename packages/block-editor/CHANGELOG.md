# @quirekit/block-editor

## 0.5.4

### Patch Changes

- Hide the empty paragraph hint in the block editor while an input method is composing text.

  块编辑器在输入拼音等组字文字时不再显示空段落提示，避免两段文字叠在一起。

- Redraw the block document file icon as a letter Q whose tail is a pen nib, and give an embedded block editor the same 44px header as the other editors. The assistant icon now uses the QuireKit mark as a face instead of a generic robot.

  重画块编辑文档的文件图标，改为带笔尖尾巴的字母 Q；嵌入使用时，块编辑器的顶栏与其他编辑器同高（44px）。AI 助手图标改用由 QuireKit 标志变化而来的小脸，不再用通用的机器人。

- Embedded editors can show the host's own commands in their File menu: `embedded.fileItems` supplies the entries and `embedded.onFileSelect` receives the choice, so a page needs only one menu. The Vue PDF editor and the OFD editor accept `readOnly` for viewing only, the spreadsheet accepts `formulaBar: false`, and the AI chat accepts `startView: "composer"` to show only the message box before the first message.

  嵌入的编辑器可以在“文件”菜单里显示宿主自己的命令：`embedded.fileItems` 提供菜单项，`embedded.onFileSelect` 接收选择，页面只需一个菜单。Vue 版 PDF 编辑器和 OFD 编辑器支持 `readOnly`，只供查看；表格支持 `formulaBar: false`；AI 对话支持 `startView: "composer"`，第一条消息之前只显示输入框。

## 0.5.3

## 0.5.2

### Patch Changes

- Undo a backup import in the block editor again. Since 0.5.1 any full document replacement cleared the undo history, including replacements recorded with `addToHistory: true`. Those now stay undoable, while opening another document still starts a fresh history.

  块编辑器导入备份后可以再次撤销。0.5.1 起，整篇替换都会清空撤销历史，连用 `addToHistory: true` 要求记录的替换也不例外。现在这类替换可以撤销，打开另一份文档仍然从空的历史开始。

## 0.5.1

### Patch Changes

- Every document editor can hand its document name, opening, saving and interface language to the host page with `embedded`. Pass an object to leave out the header or the File menu, remove individual commands with `hiddenFileItems`, or place your own controls in the header with `start` and `end`.

  各文档编辑器可用 `embedded` 把文档名、打开、保存和界面语言交给宿主页面。传入对象时，可以隐藏顶栏或“文件”菜单，用 `hiddenFileItems` 移除单个命令，用 `start` 和 `end` 在顶栏放置自己的控件。

## 0.5.0

### Patch Changes

- Use shared block references and attachment actions. Both workspaces now follow block links and let readers reopen attachments, switch their presentation and download the original file in read-only mode.

  块引用和附件操作改为两端共用。两个工作区都能定位块链接、打开附件、切换展示方式，并支持在只读状态下下载原文件。

- Use the same date editor and font sizing rules in both block editors. Calendar popovers keep the document interface font when mounted outside the editor.

  两个框架的块编辑器共用日期编辑和字号规则。日历弹层挂在编辑器外时也会沿用文档界面的字体。

- Use shared controls to edit callout and disclosure blocks, with a bottom sheet for selecting colors and emoji on phones. Disclosure titles keep their expanded state during edits and undo.

  提示块和折叠块共用编辑控件，在手机上从底部选择颜色和表情。修改或撤销标题时保留展开状态。

- Block templates now use the same schema checks, local storage, and keyboard handling in Vue and React. Both editors keep a template draft when saving fails and share the column layout and media preview controls.

  Vue 与 React 块编辑器共用模板兼容性检查、本地存储和键盘操作。保存失败时保留模板草稿，两端也共用分栏布局和媒体预览操作。

- React block documents can edit embedded diagrams and data views, work with a document assistant, and use the formatting controls on phones. Both frameworks share the underlying diagram actions, record operations and selection rules.

  React 块文档支持直接编辑内嵌图形与多维表格、使用文档助手和手机排版工具。两端共用图形命令、记录操作与选区规则。

- Block file replacement now shares one session. Confirm a replacement on a phone, recover a JSON backup and undo it without overwriting newer edits when file reading finishes late.

  块编辑器共用文件替换流程。可在手机上确认替换、恢复 JSON 备份和撤销。文件读取结束时，保留等待期间发生的新编辑。

- Share font, size and color selection rules between the two block editor toolbars. Keep the palette open while returning from precise color input and commit the active channel before leaving the touch editor.

  块编辑器的 Vue 和 React 工具栏共用字体、字号和颜色的选区校验。退出精细选色时保留色板，触屏版在返回色板前确认当前输入框的颜色。

- Keep the first block handle action attached to its source when the editor appends a trailing paragraph. Both adapters now share table insertion beside a block, including desktop grid sizing, touch defaults and undo.

  首次操作块手柄时，即使编辑器自动补齐末尾空段，菜单和拖动仍指向原块。Vue 和 React 共用块前后插入表格的流程，支持桌面选尺寸、触屏默认尺寸和撤销。

- Block links and web cards use shared actions in Vue and React. On phones, opening a link shows its actions together. Markdown keeps the same text width when switching to reading mode with comments.

  块编辑器的链接和网页卡片共用操作定义，手机端点按链接即可看到全部操作。有批注的 Markdown 文档切换到阅读模式时保持正文宽度。

- Keep block selection and its drag rectangle aligned when initial focus creates a trailing paragraph. Both editors clear the rectangle on release.

  块编辑器首次聚焦补齐尾段时保持框选范围与选框一致，松开后两端均清除选框。

- Share code settings, divider controls and footnote navigation across Vue and React. On phones the code settings menu opens at the bottom with readable labels.

  Vue 和 React 共用代码块设置、分隔线工具和脚注导航。手机上代码块设置从底部打开，长标签可正常阅读。

- Share responsive insertion dialogs, web card validation and script font choices in Block. The React math action opens the equation authoring panel and preserves editor history.

  块编辑器统一插入工具的移动面板、网页卡片校验和分文字体选项。React 端使用公式编辑面板，插入后可撤销。

- OFD hosts can open files and acknowledge saves through the mounted workspace, retaining signature checks and native packaging. Block Editor exposes the same JSON backup reader and writer as its file menu.

  OFD 宿主可以通过已挂载的工作区打开文件和确认保存，沿用签章检查与原生文件打包流程。块式编辑器开放了与文件菜单一致的 JSON 备份读写接口。

- Classic now uses the same default extensions in Vue and React, including links. An instance can replace a built-in extension by name. Markdown applies the same defaults and plugin order in both hosts. Block, flowchart and mind map integrations can use the same session factories as the built-in editors. Existing imports continue to work.

  Vue 和 React 的 Classic 现在使用同一套默认扩展，包含链接。每个实例都可以按名称替换内置扩展。Markdown 在两端采用相同的默认值和插件顺序。接入块编辑器、流程图和思维导图时，可以直接复用成品编辑器的创建函数。原有导入路径继续可用。

- Embedded data views use the host language and the same compact dialog layout in Vue and React. In a text diagram, Escape closes source search without discarding the draft. Closing or replacing a React graphic editor releases its document selection once.

  嵌入的多维表格沿用宿主语言，Vue 与 React 共用窄屏弹窗布局。编辑文本绘图时，按 Esc 可关闭源码搜索并保留草稿。关闭或切换 React 图形编辑器时，原文档选区只释放一次。

- Resize web previews with the keyboard or by dragging without reloading the embedded page. Both editors share focus handling, view switching and explicit reload actions.

  网页预览可通过键盘或拖动调整高度，调整和撤销时保留页面状态。两个块编辑器共用焦点处理、视图切换和手动重新加载操作。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Use the same text diagram controller, source editor and styles in Vue and React. Share Word file filters, block formatting and insertion commands, table actions, whiteboard file handling, and spreadsheet structure and view controls. React also uses the product icons for slide actions and OFD formatting. Import `@quirekit/text-diagram-editor-react/styles.css` when embedding the diagram editor.

  Vue 和 React 复用同一套文本绘图控制器、源码编辑器和样式。两端共享 Word 文件筛选、块格式和插入命令、块表格操作、白板文件处理、电子表格行列与视图工具。React 的演示文稿操作与 OFD 格式工具也使用统一图标。嵌入 React 文本绘图时请引入 `@quirekit/text-diagram-editor-react/styles.css`。

- Bottom sheets on phones say what leaving does: Done when changes already apply, Cancel when nothing has been written yet. Apply now sits beside Cancel at the bottom of the sheet. Toolbar entries can declare `dismissal`, and custom panels place their own confirming buttons with `QuireToolbarSheetActions`. `externalCancel` on the React document grid panel is removed.

  手机底部面板的按钮说明离开后会怎样：改动点了就生效时显示“完成”，还没有写入时显示“取消”；“应用”与“取消”并排放在面板底部。工具栏条目可用 `dismissal` 声明，自定义面板用 `QuireToolbarSheetActions` 放置确认按钮。React 文档网格面板的 `externalCancel` 已移除。

- Classic, PDF, OFD and presentation editors keep the complete drawing tools. Block Editor and Markdown applications can pass whiteboardExtensions to enable additional tools for a document. React graphic dialogs accept the same preset.

  Classic、PDF、OFD 和演示文稿编辑器继续提供完整的白板工具。块编辑器和 Markdown 宿主可用 whiteboardExtensions 为当前文档添加插件，React 图形弹窗也支持传入同一套配置。

## 0.4.0

### Patch Changes

- Document assistants now open the latest streaming reasoning block and collapse it when reasoning ends. You can scroll back or collapse the block while it streams and reopen it later. Narrower default sidebars leave more room for the document, and the presentation editor remembers manual resizing separately for each layout.

  文档助手会自动展开最新一段思考，思考结束后收起。生成时可向上回看或手动收起，结束后仍可重新展开。默认侧栏更窄，为文档留出更多空间，演示编辑器会按布局分别保留手动调整的宽度。

- The QuireKit mark in the editor title bars now ends in a tapered nib instead of a tiny quill, draws its two inner lines solid in the outline colour with a lighter weight so they stay in one colour family under any theme, and centres both the lines inside the outline and the outline inside its box.

  编辑器标题栏的 QuireKit 标志右下角改为渐细的笔锋，替换原来的小羽毛；内部两条线改为与外框同色的实心细线，任何主题色下都不再显得分成两个色系；两条线在框内居中，外框在图标区域内居中。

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

- The link toolbar now says what a link does: go to a place in the document, open a web address, or write an email. Links into the document show the text at the target instead of a generated bookmark name, hide Copy where the address is useless elsewhere, and explain when the target no longer exists.

  链接工具条按目标说明用途：跳转到文档内位置、打开链接或写邮件。文档内的链接显示目标处的文字，不再露出自动生成的书签名；复制后在别处没有用的地址不再提供复制；目标被删除时按钮不可用并说明原因。

- On phones, mind maps, flowcharts, whiteboards, data views and text diagrams open in full-screen workspaces with persistent save controls. The spreadsheet function library and column options open from the bottom and let you return without losing the current search or selection. Narrow editors keep more room for the document, slide or drawing. This update also improves color-picker focus, custom table sizes, keyboard navigation for custom slide shows and English drawing controls.

  手机上的思维导图、流程图、白板、多维表格和文本绘图改为全屏编辑，保存或应用按钮保持可见。表格函数库和列选项从底部打开，返回时保留搜索内容或原选区。窄屏下为正文、幻灯片和画布留出更多空间，同时改进选色后回焦、自定义插表、放映列表键盘操作和英文绘图控件。

- Date and time pickers, including their range forms, now open from a press anywhere in the field and no longer accept typing by default. Pressing the start or end value edits that side first, the clear button only clears, and focus returns to the field after closing. Set `editable` to allow typed values; `DateInput` and `TimeInput` are unchanged. In the OFD editor, choosing a date with the keyboard inside a content control dialog now works on the first opening.

  日期、时间选择器及其范围形式现在点击框内任意位置即可打开面板，默认不再接受键入。点击开始或结束的值会先编辑对应一侧，清除按钮只负责清除，关闭后焦点回到输入框。需要键入时设置 `editable`；`DateInput` 和 `TimeInput` 保持不变。OFD 编辑器的内容控件对话框首次打开日历时，也可以直接用键盘选择日期。

- Drag the divider or use the arrow keys to resize the assistant in Classic, Block, Markdown, Sheet, PDF and OFD editors. Each layout keeps its width while the editor stays open. Double-click the divider or press Enter to restore the default.

  Classic、块编辑器、Markdown、表格、PDF 和 OFD 编辑器支持拖动分隔线或使用方向键调整助手宽度。编辑器打开期间，各种布局分别记住手动宽度。双击分隔线或按回车可恢复默认宽度。

- Editor UI now exposes framework-independent workspace and formatting helpers alongside shared Vue controls. Editors show the accepted document name after renaming. Classic keeps focus when you click a toolbar field again immediately after a command, and the presentation editor shows numeric font sizes in English. Inline color menus let you return to the palette and switch formats without losing the selected text in OFD.

  Editor UI 提供独立于框架的工作区与格式工具以及共享 Vue 控件。重命名后，标题显示编辑器实际接受的名称。Classic 执行命令后立即再次点击工具栏输入框时，焦点会留在该输入框。演示文稿编辑器的英文界面使用数字字号。内嵌颜色菜单支持返回快捷色板，OFD 中切换颜色格式时会保留文字选区。

- Classic now applies a table fill once when you finish picking a color. File language menus, password prompts, history filters and page settings share controls across editors. The OFD file menu stays open after editing text. The flowchart template picker groups categories in a dropdown, and outline and slide effects now show the current choice in a shared list or gallery.

  Classic 表格拖动选色时只在松手后写入一次。各编辑器共用语言菜单、打开密码弹窗、历史记录筛选和页面设置控件。OFD 编辑文字后打开文件菜单，焦点会留在菜单内。流程图模板分类收进下拉框，轮廓和演示稿效果通过列表或预设图库标明当前选项。

- Restored theme colors for error messages, keyboard focus rings and selected rows in Vue editors. The PPTX editor now highlights the current color and font schemes with the editor theme. Panels and previews use the shared theme’s borders, shadows and type styles. Signature previews keep their white background in both light and dark mode.

  修复 Vue 编辑器中错误提示、键盘焦点轮廓和选中行的颜色。PPTX 编辑器使用界面主题色标出当前配色方案和字体方案。面板和预览区改用公共主题的边框、阴影和文字样式，签名预览在明暗模式下均保持白底。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Add a dedicated `documentOutline` icon and use it for every outline entry, so the outline no longer shares the tree icon with mind maps. Quire Mind shows its own mind-map mark.

  新增专用的 `documentOutline` 大纲图标，所有大纲入口改用它，不再与思维导图共用树形图标；Quire Mind 的标识改用思维导图图标。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

## 0.0.3

### Patch Changes

- Ship the command and AI capability typings that were missing from the published declarations, so `editor.commands` type-checks the HTML sandbox commands and the Block Editor footnote, math, code, attachment, web card and definition commands without extra setup.

  补上已发布类型声明中缺失的命令与 AI 能力类型，`editor.commands` 调用 HTML 沙箱命令，以及 Block Editor 的脚注、公式、代码、附件、网页卡片和定义命令时，不再需要额外声明。

## 0.0.2

### Patch Changes

- The Block editor now declares how its content merges in collaboration, and block identities are no longer rewritten when a peer receives a collaborative change. Numbering and table merge rules live in the shared models, so Classic and Block use the same ones.

  Block 编辑器现在声明了协同时内容如何合并，成员收到协同改动时不再改写块身份。编号与表格的合并规则放在共享模型包中，Classic 与 Block 共用。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

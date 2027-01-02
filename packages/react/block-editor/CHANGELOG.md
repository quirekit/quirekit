# @quirekit/block-editor-react

## 0.5.4

### Patch Changes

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

- Classic now uses the same default extensions in Vue and React, including links. An instance can replace a built-in extension by name. Markdown applies the same defaults and plugin order in both hosts. Block, flowchart and mind map integrations can use the same session factories as the built-in editors. Existing imports continue to work.

  Vue 和 React 的 Classic 现在使用同一套默认扩展，包含链接。每个实例都可以按名称替换内置扩展。Markdown 在两端采用相同的默认值和插件顺序。接入块编辑器、流程图和思维导图时，可以直接复用成品编辑器的创建函数。原有导入路径继续可用。

- Embedded whiteboards use shared preview actions and load the drawing editor on demand. On small screens the table toolbar follows the selected row so the following block stays accessible.

  内嵌白板共用预览操作，按需加载绘图编辑器。小屏幕下表格工具栏跟随选中行，避免遮挡下一个内容块。

- Embedded data views use the host language and the same compact dialog layout in Vue and React. In a text diagram, Escape closes source search without discarding the draft. Closing or replacing a React graphic editor releases its document selection once.

  嵌入的多维表格沿用宿主语言，Vue 与 React 共用窄屏弹窗布局。编辑文本绘图时，按 Esc 可关闭源码搜索并保留草稿。关闭或切换 React 图形编辑器时，原文档选区只释放一次。

- Resize web previews with the keyboard or by dragging without reloading the embedded page. Both editors share focus handling, view switching and explicit reload actions.

  网页预览可通过键盘或拖动调整高度，调整和撤销时保留页面状态。两个块编辑器共用焦点处理、视图切换和手动重新加载操作。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Block, Markdown, OFD and presentation hosts load React diagram editors through one lazy entry. Closing a dialog or replacing its document releases the captured target once.

  块编辑器、Markdown、OFD 和演示文稿共用按需加载的 React 图形编辑入口。关闭对话框或更换文档时只释放一次编辑目标。

- React checkboxes and switches now forward data attributes and inline styles to their visible labels. Markdown task markers retain their prose styling boundary, and block task checkboxes respect the document's list indentation.

  React 的复选框和开关会把数据属性与内联样式传给可见标签。Markdown 任务标记保留独立于正文的样式，块编辑器的任务复选框按文档列表缩进对齐。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- The public editor styles now include their embedded drawing workspaces. OFD and PDF diagram dialogs use the diagram theme so the document accent does not change a saved image.

  宿主的公开样式入口已包含嵌入式图形工作区。OFD 和 PDF 图形弹窗使用图形主题，宿主强调色不会改变图表保存后的外观。

- Use the same text diagram controller, source editor and styles in Vue and React. Share Word file filters, block formatting and insertion commands, table actions, whiteboard file handling, and spreadsheet structure and view controls. React also uses the product icons for slide actions and OFD formatting. Import `@quirekit/text-diagram-editor-react/styles.css` when embedding the diagram editor.

  Vue 和 React 复用同一套文本绘图控制器、源码编辑器和样式。两端共享 Word 文件筛选、块格式和插入命令、块表格操作、白板文件处理、电子表格行列与视图工具。React 的演示文稿操作与 OFD 格式工具也使用统一图标。嵌入 React 文本绘图时请引入 `@quirekit/text-diagram-editor-react/styles.css`。

- Use the same underline gallery, line spacing choices and mobile split-button behavior in both frameworks. Touch controls preserve their primary action when opening a menu.

  两个框架使用相同的下划线样式预览、行距选项和手机分组按钮规则。触屏展开菜单时仍可使用按钮的主操作。

- Classic, PDF, OFD and presentation editors keep the complete drawing tools. Block Editor and Markdown applications can pass whiteboardExtensions to enable additional tools for a document. React graphic dialogs accept the same preset.

  Classic、PDF、OFD 和演示文稿编辑器继续提供完整的白板工具。块编辑器和 Markdown 宿主可用 whiteboardExtensions 为当前文档添加插件，React 图形弹窗也支持传入同一套配置。

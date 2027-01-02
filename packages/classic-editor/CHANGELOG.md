# @quirekit/classic-editor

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

- Fixed floating tables with a wider preferred width now expand their columns to match the area reserved for wrapping and OFD export. New fixed floating tables without an explicit width retain their narrow grid when reopened from DOCX. Classic OFD exports also retain ordinary inline text controls in editable paragraphs while preserving protected and placeholder content as drawn.

  固定列宽浮动表格的首选总宽大于网格宽度时，列宽会按比例增大，使单元格与绕排及 OFD 导出区域一致。未设置总宽的新建固定浮动表格在 DOCX 中重开后仍保留窄表宽度。Classic 导出 OFD 时，普通行内富文本及纯文本控件的文字可随段落续编，受保护内容和占位提示保留原始绘制。

- The comment and revision panel beside the paper now stays open with the AI assistant and keeps its filters, selection and drafts when the assistant opens or closes. It is always 340 pixels wide; when the window is too narrow the workspace scrolls sideways, and choosing an item brings the panel into view. The narrow-window marker strip is removed. The outline can be resized by dragging its edge or with the arrow keys, double-click restores the default width, and the chosen width is remembered.

  纸张旁的批注与修订面板现在可以和 AI 助手同时打开，开关助手不会改变它的筛选、选中项和草稿。面板固定 340 像素宽，窗口不够宽时工作区横向滚动，点选条目会把面板滚入视野；窄窗口下的标记条已移除。大纲可以拖动边缘或用方向键调整宽度，双击恢复默认，所选宽度会被记住。

- Every document editor can hand its document name, opening, saving and interface language to the host page with `embedded`. Pass an object to leave out the header or the File menu, remove individual commands with `hiddenFileItems`, or place your own controls in the header with `start` and `end`.

  各文档编辑器可用 `embedded` 把文档名、打开、保存和界面语言交给宿主页面。传入对象时，可以隐藏顶栏或“文件”菜单，用 `hiddenFileItems` 移除单个命令，用 `start` 和 `end` 在顶栏放置自己的控件。

- Fixed-layout exports now use the physical body area on vertical pages. Classic OFD exports retain editable paragraphs around vertical sections, small caps and independent text drawings. Ordinary rich text controls can contribute paragraphs, and empty table cells can use a supplied font even on pages without other text.

  固定版式导出现在使用竖排页面的物理版心。Classic 导出 OFD 时，竖排节、小型大写字母和独立文字图元旁的段落可以继续编辑。普通富文本控件内的正文可按段落编辑，整页没有其他文字时，空表格也能使用导出时提供的字体。

- Correct section page counts, note separators and column wrap at touching edges. Classic OFD export preserves positioned paragraph frames and vertical text alignment, and keeps real tabs editable without including leader dots in searchable text.

  修复连续节页数、后续节脚注分隔段和分栏边界的换行。Classic 导出 OFD 时保留独立段落框与文字顶底对齐的外观，制表位前导符不再混入可搜索正文，原始制表符仍可编辑。

- Keep shared headers and footers editable when a Classic document contains vertical headings, explicit empty stories or a blank sheet before a closing imprint. Preserve inherited non-page-number text, use the original space of fixed footers, and keep the closing table editable when its only trailing blocks are empty anchors.

  Classic 文档含竖排标题、明确留空的页眉页脚或版记前的补白页时，导出的 OFD 可继续编辑共享页眉页脚。保留继承的非页码文字和固定页脚已有空间，版记表格仅有空锚点跟随时仍可编辑。

- Choose a parameter type from the library, drag it into the document or create it without inserting it. Move one occurrence without changing its format or shared answer. Rapid edits and undo or redo in a form can share a rendering frame while preserving each history step. The font picker checks candidate fonts when opened.

  可以从参数库选择类型，拖入正文或仅新建。移动一处参数时保留原格式和共用值。连续填写、撤销和重做可以在同一帧绘制，每一步历史仍然保留。字体菜单在展开时检查候选字体。

- Classic supports inline and block rich text parameters. Each answer lives in one document control. Jump there from the sidebar or read and write formatted document fragments through the form API. Authors can also review blanks and placeholders, convert them to parameters together, and undo the conversion in one step.

  Classic 支持行内和整段富文本参数。每个答案只保存在一处正文控件中，可从侧栏跳转编辑，也可通过表单接口读写带格式的文档片段。作者还可核对正文中的空白和占位文字，批量转成参数，并一步撤销。

- Ordinary Word controls can share a tag with a parameter without changing its value when the document is reopened. When a link cannot be verified, the editor keeps the original text and explains how to link the control manually. Editable DOCX files retain extensions written by newer versions. Final copies keep ordinary controls and remove parameter metadata.

  重新打开 DOCX 时，与参数标签相同的普通 Word 控件不再改写参数值。遇到无法确认归属的控件时，编辑器保留原文并提示手动关联的方法。保存可填写文档时保留新版写入的扩展信息。导出定稿副本时保留普通控件，清除参数数据及其扩展信息。

- Insert a picture parameter from the Classic library. Set its maximum size in millimetres and choose whether to fit or crop the image. Select, replace or clear a picture in the document or panel. External forms can pass a file with `fillPicture` or use a registered media reference.

  Classic 参数库可插入图片，按毫米设置最大宽高，选择完整显示或裁剪铺满。在正文和面板都可选图、换图或清空。外部表单可通过 `fillPicture` 传文件，也可直接填写已登记的图片资源。

## 0.5.0

### Patch Changes

- The assistant now knows what became of its edits: accepted, rejected, decided one by one, undone or redone. The next request tells it what changed, and compaction summaries state the final result instead of calling settled edits pending. Review cards follow undo and redo. The assistant can also look at pages that were never scrolled into view, with either render backend.

  AI 现在知道自己的修改最后怎么样了：接受、拒绝、逐条处理、撤销还是重做。下一次请求会告诉它有哪些变化，压缩摘要也按最终结果写，不再把处理过的修改说成待审阅。审阅卡会随撤销和重做更新。没有滚动到的页面，AI 也能直接查看，两种渲染方式都支持。

- A block that cannot be dropped where the pointer is says why on the drag preview, including when it is carried out of its own cell, text box or header.

  拖动的块放不到指针处时，拖动预览上写明原因，包括拖出所在的单元格、文本框或页眉页脚。

- React Classic now supports the same document block handles and keyboard menu as Vue. Drag blocks, change heading styles, move or insert content and undo changes. Both menus use the document’s style registry, bilingual insert search and selection rules for captions and comments. Opening a nested picker over the mouse pointer with the keyboard keeps its parent menus open.

  React Classic 支持与 Vue 相同的正文块手柄和快捷键菜单，可拖动块、切换标题样式、移动或插入内容并撤销操作。两端共用文档样式注册表、双语插入搜索，以及题注和批注的选区判断。用键盘打开多级选择器时，即使新面板盖住鼠标位置，父菜单也会保持打开。

- Dragging in the More Colors editor for text or background color now undoes in one step; each drag is its own step.

  在“更多颜色”里拖动调整文字或底纹颜色，一次拖动只占一步撤销；每次拖动各算一步。

- Deleting text now removes the comments it fully contained, as Word does: a comment goes with its replies once every anchor is deleted, one undo brings it back, and cut and paste, partial deletion, tracked deletion until accepted and comments imported without anchors keep it. Deleting a section also removes the headers and footers only it used, so select-all delete no longer leaves hidden header text behind for proofing. The status bar word count leaves out headers, footers and comments. A confirmation dialog opened from a menu item no longer closes as the menu closes, so deleting a comment works again after a cancelled first attempt.

  删除正文时会像 Word 一样移除被完全删掉的批注：一条批注的锚点全部删除后，批注连同回复一起移除，一次撤销即可恢复；剪切后粘贴、只删一部分、修订模式下的删除（接受前）以及导入时就没有锚点的批注都会保留。删除一节时也会移除只有该节使用的页眉页脚，全选删除后不再留下看不见的页眉文字被校对。状态栏字数不再计入页眉、页脚和批注。从菜单项打开的确认框不会再随菜单关闭而一起关掉，取消过一次后再删除批注也能正常弹出确认。

- Document converters can assemble the Classic and Word schemas without mounting an editor. OFD import and export now reuse these extensions without loading framework UI.

  文档转换可以直接组装 Classic 和 Word 文档模型，无需挂载编辑器。OFD 导入和导出复用这些扩展，避免加载界面框架。

- `setDocumentStatus()` shows a short host-owned state beside the document name, such as where the document is saved and whether it has unsaved changes.

  新增 `setDocumentStatus()`，可以在文档名称旁显示宿主提供的简短状态，例如文档保存在哪里、是否有未保存的改动。

- Classic can now open password-protected DOCX files in both the Vue and React editors. A password dialog appears when opening; a wrong password can be retried, and cancelling, also while the password is being checked, keeps the current document. Saving or exporting keeps the original password, and File › Open password… sets a password on any document, replaces it, or removes it after a confirmation. Office 2007 Standard AES encryption now opens as well and is saved back with modern Agile encryption. Unsupported encryption, damaged encrypted files and oversized files each get their own message. The password and the decrypted content stay in this device's memory and are cleared when another document is opened or the editor closes. The React open-password dialog keeps its Cancel button available while checking.

  Classic 的 Vue 与 React 编辑器都能打开设置了打开密码的 DOCX。打开时弹出密码框，输错可以重新输入，取消（包括核对密码期间）会保留当前文档。保存或导出时沿用原密码；文件菜单“打开密码…”可以给任意文档设置、修改密码，确认后也可以删除密码。Office 2007 的 Standard AES 加密现在也能打开，保存时改用新版 Agile 加密。不支持的加密方式、损坏的加密文件和超出上限的文件分别给出不同提示。密码和解密后的内容只在本机内存中，打开其他文档或关闭编辑器时清除。React 版打开密码框在核对密码期间也可以点“取消”。

- Checking whether an application-registered font is available now loads a single face of it. Large CJK families such as Noto Sans SC are no longer downloaded in every weight and subset when a document opens.

  检查宿主注册的字体是否可用时只加载其中一个字形文件。打开文档时，不再把 Noto Sans SC 这类大型中文字体的所有字重和分片全部下载。

- Classic can now create an unmounted editor from its default preset without installing Vue. The mounted and headless kits share mark ordering and commands. Vue plugins retain their component and reactive input types.

  Classic 的默认预设可以在未安装 Vue 的项目中创建无界面编辑器。两端共用标记顺序和命令，Vue 插件保留组件与响应式输入的类型检查。

- The mobile editing bar now binds keyboard handling to its workspace, so the controls can mount while the document view is being created or replaced.

  移动编辑栏通过工作区管理键盘焦点，创建或替换文档视图期间也可以挂载工具栏。

- The Classic Notes menu and panel now share footnote and endnote commands, numbering choices and navigation across Vue and React.

  Classic 的注释菜单和面板在 Vue 与 React 中共用脚注和尾注命令、编号选项及跳转操作。

- ClassicEditor and ClassicEditorWorkspace now accept a shared preset for document extensions, a native React ribbon and on-demand file operations. The default editor stays lightweight. Collapsed menus and split buttons respect the React toolbar’s bottom sheet setting. Page controls, browser fonts and embedded drawing previews can reuse the same editor UI helpers across frameworks.

  ClassicEditor 和 ClassicEditorWorkspace 可通过同一预设装配文档扩展、原生 React 功能区和按需加载的文件操作。默认编辑器继续使用轻量配置。React 工具栏折叠后的菜单和拆分按钮沿用底部弹出设置。两端可复用页面设置、浏览器字体和嵌入绘图预览的公共逻辑。

- PageUp and PageDown move the caret by one screen instead of jumping to the start or end of the document, keeping the caret at the same height on screen; with Shift they extend the selection.

  PageUp、PageDown 改为每次翻一屏，插入点停在屏幕上相同的高度，不再直接跳到文档首尾；按住 Shift 时扩大选区。

- Classic shares its font loading, page layout, zoom and outline tracking between Vue and React. The React workspace keeps the review column aligned with the paper, uses the same touch editing tasks and shows symbol and rule choices from the shared models.

  Classic 在 Vue 和 React 间复用字体加载、页面布局、缩放与大纲跟随逻辑。React 工作区的修订栏跟随纸张定位，手机端复用编辑任务栏，符号和分隔线选项来自同一份数据。

- The React Word workspace now uses the same picture controls, positioning rules and selection targets as Vue. The picture toolbar adapts to narrow screens and keeps changes undoable.

  React 的 Word 工作区和 Vue 共用图片操作、定位规则和选区。图片工具栏适应窄屏，修改后可以撤销。

- Classic for React now supports Page Up and Page Down. The Word Pro preset keeps formatting when pasting external HTML and reports changes that could not be tracked. The optional Classic collaboration panel lets React users locate edits, compare and save versions, and confirm a restore. Vue and React share the panel styles and version services.

  React 版 Classic 支持上下翻页。Word Pro 预设粘贴外部 HTML 时保留格式，并提示未能跟踪的修订。React 可接入 Classic 协作面板，定位修改、保存和对比版本，并在确认后恢复。Vue 与 React 共用面板样式和版本服务。

- Use ClassicEditor for an embedded React ribbon or ClassicEditorWorkspace for document naming, local files and zoom. Both support paged Canvas and SVG editing, formatting, insertion and search. Import the Classic React stylesheet alongside UI and Editor UI. DOCX actions are available when a host supplies a converter. Vue and React share text command definitions and search rules.

  React 嵌入版 ClassicEditor 和带文档标题、本地文件菜单与缩放的 ClassicEditorWorkspace 共用分页编辑、文字格式、插入和查找替换功能。除 UI 和 Editor UI 样式外还需引入 Classic React 的样式。宿主提供转换器后可使用 DOCX 文件操作。Vue 与 React 共用文字命令定义和查找规则。

- Use the Classic proofing panel, fonts and AutoCorrect settings in React. Vue and React now share the settings navigation, proofing actions and license information display.

  React 现可使用 Classic 校对面板、字体与自动更正设置。Vue 与 React 共用设置导航、校对操作和授权信息展示。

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

- The status bar word count no longer counts the placeholder text of pictures, shapes, formulas, footnote references and embedded diagrams; field results still count.

  状态栏字数不再把图片、形状、公式、脚注引用和内嵌图表的占位文字算进去；域的结果仍然计入。

- The mobile document assistant now opens above the paper and its development notice, so the model settings and return controls remain reachable.

  手机上的文档助手现在覆盖纸张及开发版标识，模型设置和返回按钮均可正常点击。

- Outline menus, popovers and select lists faintly in dark themes so they stand out from dialogs of the same color. Switching the Classic editor to dark now applies the dark shadows as well.

  深色主题的菜单、气泡和选择列表带一圈浅边，叠在同色对话框上时也能看清范围；Classic 编辑器切换到深色时同步使用深色投影。

- A data view inserted or deleted whole with changes tracked is now listed as a change that can be accepted or rejected, alone or with all others, and is saved as Word writes a control inserted or deleted whole, so Word decides it the same way. Deleting a data view another reviewer inserted keeps their insertion pending under the deletion; a file where only part of the table carries the change opens it as ordinary Word content.

  在修订状态下整体插入或删除的多维表格，现在会列为一条修订，可以单独或全部接受、拒绝；存盘时按 Word 整体插入、删除内容控件的写法写出，Word 里也能同样决定。删除别人插入的多维表格时，对方的插入仍留在删除之下待决定；文件里只有部分表格带这条修订时，按普通 Word 内容打开。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Classic now uses the same default extensions in Vue and React, including links. An instance can replace a built-in extension by name. Markdown applies the same defaults and plugin order in both hosts. Block, flowchart and mind map integrations can use the same session factories as the built-in editors. Existing imports continue to work.

  Vue 和 React 的 Classic 现在使用同一套默认扩展，包含链接。每个实例都可以按名称替换内置扩展。Markdown 在两端采用相同的默认值和插件顺序。接入块编辑器、流程图和思维导图时，可以直接复用成品编辑器的创建函数。原有导入路径继续可用。

- Embedded data views use the host language and the same compact dialog layout in Vue and React. In a text diagram, Escape closes source search without discarding the draft. Closing or replacing a React graphic editor releases its document selection once.

  嵌入的多维表格沿用宿主语言，Vue 与 React 共用窄屏弹窗布局。编辑文本绘图时，按 Esc 可关闭源码搜索并保留草稿。关闭或切换 React 图形编辑器时，原文档选区只释放一次。

- Fields can now be updated where Word users look for it: right-clicking a field selects it and offers Update Field, Lock or Unlock, Convert to Text and Delete; F9 updates the field at the caret or every field in the selection as one undo step; DATE and TIME fields show the current date and time when a document opens, without an undo step or unsaved change. The field dialog shows the current and updated result side by side with an Update button, Insert has a new Date and Time dialog that inserts plain text or, with Update automatically checked, a DATE or TIME field, and the References menu ends with Update All Fields.

  域现在可以在 Word 用户熟悉的地方更新：右键点域会先选中它，并提供更新域、锁定或解锁、转为普通文字和删除；F9 更新光标处的域或选区里全部的域，一次按键一步撤销；打开文档时 DATE 和 TIME 域显示当前日期和时间，不产生撤销步骤，也不算未保存。编辑域对话框把现在显示和更新后的结果并排放在一起并配“更新”按钮；插入页新增“日期和时间”对话框，默认插入普通文字，勾选“自动更新”时插入 DATE 或 TIME 域；“引用”菜单末尾加了“更新全部域”。

- On phones the font hub opens as a bottom sheet. Configure or add sources inside the Font sources tab on all screen sizes. Classic also opens file results in a bottom sheet on phones. Font sources now offer only connection formats supported by the host. Both editors confirm removal, validate required settings and mask secrets in the same font workspace. React keeps failed edits available for retry and restores focus when settings close.

  手机端字体中心从底部展开。桌面和手机都在“字体源”页内添加和配置来源，不再叠加弹窗。Classic 的文件操作结果也会在手机底部展开。字体中心只提供宿主支持的接入方式。两个框架都在同一布局中确认移除、校验必填设置并遮罩密钥。React 保存失败后保留输入以便重试，关闭设置后焦点返回原入口。

- Grow Font and Shrink Font now step from the size text is shown at: text without a direct size starts from the size its paragraph style gives it rather than from 12 pt, so 11 pt body text grows to 12 pt and shrinks to 10 pt. Editors that give FontSize no `resolveInheritedFontSize` keep stepping from 12 pt.

  增大字号、减小字号现在从文字实际显示的字号算下一档：没有直接设字号的文字从段落样式给的字号起算，不再按 12 磅，所以 11 磅正文增大到 12 磅、减小到 10 磅。没有给 FontSize 设 `resolveInheritedFontSize` 的编辑器仍从 12 磅起算。

- An automatic imprint stays automatic when a Word file is exported before its place is known, or when it does not fit on one page. In the file it starts on an even page of its own, keeps its settings and is placed automatically again after reopening. The export result now says that the imprint may be on another page, instead of reporting a formatting difference.

  版记的位置还没排出来，或者一页里放不下时，导出的 Word 文件仍会保留自动版记。文件里版记另起一个偶数页，设置都在，重新打开后继续自动排版。导出结果会说明版记的位置可能不同，不再笼统地说样式有差异。

- A document saved as QuireKit JSON now carries the bytes of embedded objects, SmartArt and other preserved Word parts that are not images, so saving it as DOCX again writes them in full. When such a part is missing, as in a JSON file saved earlier, the object that needs it is left out with a notice instead of being written as an empty part that Word may refuse to open; a missing image is written as a blank one.

  存成 QuireKit JSON 的文档，现在带上嵌入对象、SmartArt 等图片以外的保留部件内容，再存成 DOCX 时能完整写出。缺了这类部件时（例如以前存的 JSON），去掉用到它的对象并提示，不再写成空部件，以免 Word 打不开；缺的是图片时写成空白图。

- React OFD workspaces can now import forms in batches, manage document and hospital templates, and preview printed samples. Vue and React share the template workflows, link fields and context card behavior. React also exposes the font catalog controls, restores keyboard focus when switching dialogs and keeps Vue out of the Classic DOCX file service and Word Pro React declarations.

  React OFD 工作区支持批量导入表单、管理文档和院级模板、预览打印样张。Vue 和 React 共用模板流程、链接字段和上下文卡片交互。React 还开放了字体库页签和结果区组件，修复了切换弹窗时焦点丢失的问题。Classic 的 DOCX 文件服务和 Word Pro 的 React 类型声明已移除对 Vue 的依赖。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Footnotes, endnotes and comments no longer take text boxes or shapes with text, because Word cannot open a file that has them there. Pasting such a box into a note or comment pastes only its text, after the paragraph it sat in; inserting or dragging one there is refused with a notice. A text box already in a note or comment, as in a document opened from elsewhere, is saved to DOCX as its text, and the save tells how many were written this way.

  脚注、尾注和批注里不再放文本框和能写字的形状，因为 Word 打不开这些位置有文本框的文件。往注释或批注里粘贴这类对象时，只粘贴里面的文字，放在原来所在段落之后；在这些位置插入或拖入会被拒绝并给出提示。注释或批注里原本就有的文本框（例如从别处打开的文档），存成 DOCX 时写成文字，保存结果会说明有几个这样写出。

- Every command in the Classic editor now has an icon of its own, the same one in the toolbar, menus, floating bars and phone panels. Phonetic guide, enclosed characters, drop cap, AutoCorrect, paste as text, cell shading, page background, margins, document grid, page number, page borders, text box and content controls have new drawings; the paint bucket stays with text background, the ruler with the ruler and the translation sign with the interface language. Section breaks, table AutoFit, shape and proofing rows that stood beside rows with icons have one too. Context menu contributions accept `submenuIcon` for the row that opens a submenu.

  Classic 编辑器里每个命令都有自己的图标，工具栏、菜单、浮条和手机面板用同一个。拼音指南、带圈字符、首字下沉、自动更正、只保留文本、单元格底纹、页面背景、页边距、文档网格、页码、页面边框、文本框和内容控件换了新图形；油漆桶只表示文字背景色，直尺只表示标尺，翻译图标只表示界面语言。分节符、表格自动调整、图形和校对菜单里原来空着的几行也补上了图标。右键菜单扩展可用 `submenuIcon` 设定打开子菜单那一行的图标。

- Use the same Word field forms, paste diagnostics, JSON resources, review labels and PDF comparison in Vue and React. React projects can install these editors without Vue. Vue consumers of the UI entry should provide Vue and Ark UI Vue.

  Vue 和 React 共用 Word 域表单、粘贴诊断、JSON 资源处理、审阅标签和 PDF 对比。React 项目可独立安装编辑器。使用 Vue 组件入口时请提供 Vue 和 Ark UI Vue。

- A paste that succeeds but leaves some content out is now reported as a warning, with the reason, instead of as a failed task with a red cross and "Not completed".

  粘贴成功但略过部分内容时，现在显示为警告并写明原因，不再显示红叉和“未完成”。

- The editing source embedded in a Classic PDF export no longer carries data kept from an imported DOCX: original comments and their authors, author and company properties, custom XML, building blocks, sensitivity labels and mail merge connections. Hidden text inside inline content controls is left out too. PDFs exported by earlier versions from an imported DOCX can still contain this data; export them again before sharing. Use `editableSource: false` to write the pages alone.

  Classic 导出 PDF 时附带的源文档不再带出导入 DOCX 时保留的数据：原始批注及批注作者、作者与公司信息、自定义 XML、构建基块、敏感度标签和邮件合并连接。行内内容控件里的隐藏文字也不再写入。旧版本从导入的 DOCX 导出的 PDF 仍可能含有这些数据，对外分享前请重新导出。只需要页面时可设置 `editableSource: false`。

- Shortcuts read the same everywhere: `⌘⇧S` on a Mac, `Ctrl+Shift+S` elsewhere. `QuireKbd`, menus and tooltips share the rule, and `Mod` stands for the platform's command key. In Classic, alignment buttons and ⌘L / ⌘R now name and use the side of the page in right-to-left paragraphs too. Page background swatches have color names, the breaks menu says which group inserts a break and which changes where the current section starts, and "Distribute columns" and "Same as previous" are used throughout.

  快捷键写法统一：Mac 用 `⌘⇧S`，其他系统用 `Ctrl+Shift+S`；`QuireKbd`、菜单和提示共用同一规则，`Mod` 代表平台命令键。Classic 里从右到左的段落，对齐按钮和 ⌘L、⌘R 也按页面左右命名和生效。页面背景色块有了颜色名称，“分页”菜单写清哪组是插入分节符、哪组是修改本节起始位置，“平均分布各列”“与上一节相同”全部统一。

- Use the shared editor controls in React for object selection, table gestures, search, file menus, page settings, signature and seal appearances, and font management. Classic now shares its icon catalog across frameworks. Import `@quirekit/editor-ui-react/styles.css` after the base UI stylesheet for editor controls.

  React 新增对象选框、表格手势、查找、文件菜单、页面设置、签名与印章图样和字体管理等编辑器控件。Classic 在两个框架中共用图标目录。使用编辑器控件时，请在基础组件样式之后引入 `@quirekit/editor-ui-react/styles.css`。

- Clicking a list number or bullet in the React Word editor now opens the same menu as in Vue: restart numbering, continue numbering or remove it.

  React 版 Word 编辑器点击编号或项目符号，会打开与 Vue 相同的菜单：重新编号、继续编号或去掉编号。

- The React review margin draws the lines between tracked changes and their cards, and highlights them for the selected or pointed change, as the Vue editor does. After a page setting or another toolbar popup changes the document, typing and undo go back to the document.

  React 审阅栏的页边卡片画出与正文修订之间的连线，选中或指向某条修订时突出对应连线，与 Vue 版一致。在页面设置等工具栏弹层里改动文档后，焦点回到正文，可以直接输入和撤销。

- The review tools use one counter such as "Change 2 of 6" to show where you are and to switch between changes and comments. While changes are tracked, the status bar says so on every ribbon tab, and clicking it shows the switch. Radio rows in menus can show a short suffix. Hosts can open a ribbon tab with `revealClassicEditorRibbonTab`.

  审阅工具用一个计数下拉（例如“第 2 / 6 处修订”）显示当前位置，并在修订和批注之间切换。开启修订后，任何页签的状态栏都会显示“正在修订”，点击可找到开关。菜单的单选行可以显示简短附加文字。宿主可以用 `revealClassicEditorRibbonTab` 打开指定页签。

- Typing and scrolling stay quick in documents with many comments and revisions while the review panel is open. Only cards near the window are mounted, and an edit updates only the cards whose text changed. In the list, items on one page follow document order, the same order as the arrow keys and the Previous and Next buttons. Cards for text boxes, notes and table rows that go on overleaf appear in their final place instead of shifting after a scroll or jump.

  批注和修订很多时，开着审阅栏打字和滚动更流畅。只挂载窗口附近的卡片，编辑后只更新内容有变化的卡片。列表里同一页的条目按文档顺序排列，与方向键和上一条、下一条的顺序一致。滚动或跳转后，文本框、脚注和跨页表格行的卡片直接出现在最终位置，不再先出现再挪动。

- The Home, Insert, Page and View tabs of the Classic editor show their common tools in one row and keep the rest in a labelled "More" menu, in the same order in Vue and React. Contents, captions, bookmarks and notes share a References menu, page and section breaks share a Breaks menu, paper orientation and size share one panel, and invisible characters, hidden text, bookmarks and field shading share Show marks. Edit note and Return to reference are in the context menu, and Document properties is in the ☰ menu. Font scope, superscript, subscript, text background color and distributed alignment stand in the Home row beside a narrower font box. On a narrower window the less used tools move into "More" first and the others follow from right to left; the ribbon no longer scrolls sideways, and the `shell.ribbonOverflow` option is removed. Watermark, paragraph shading and the note commands have their own icons. Plugin buttons stay beside "More" by default or go straight into it with `collapse: "always"`; `addRibbonLayouts` sets the order of a tab, and its `collapseFirst` lists what leaves the row first. The Toolbar component gains `overflow="menu"` and `collapse: "first"`.

  Classic 编辑器的开始、插入、页面、视图四个页签把常用工具放在一行，其余收进带文字的“更多”菜单，Vue 与 React 次序一致。目录、题注、书签和注释合成“引用”，分页符和分节符合成“分页”，纸张方向和大小在同一个面板，不可见字符、隐藏文字、书签和域底纹合成“显示标记”。“编辑注释”“返回引用”在右键菜单，“文档属性”在 ☰ 菜单。“开始”平铺字体应用到、上标、下标、文字背景色和分散对齐，字体框改窄。窗口变窄时较少用的几项先收进“更多”，其余从右往左收，工具栏不再左右滚动，`shell.ribbonOverflow` 选项已删除。水印、段落底纹和注释命令有了各自的图标。插件按钮默认放在“更多”旁边，也可用 `collapse: "always"` 直接放进去；`addRibbonLayouts` 可设定页签次序，其中 `collapseFirst` 写明哪些先收。Toolbar 组件新增 `overflow="menu"` 和 `collapse: "first"`。

- A Classic document no longer fails to save as DOCX because one part of it cannot be written. A change that has no Word form is saved as the document looks now, deleted content included, and everything else is saved as usual; numbering, notes, comments, headers and embedded parts that do not fit the document are repaired or left out one by one. The saving message says which kinds of changes were affected and how many, and the changes stay pending in the editor and in `.qdoc` files. When a file is opened, one damaged revision record no longer discards the others. Strict export still fails as before.

  Classic 文档不会再因为有一处写不出来就存不成 DOCX。没有 Word 写法的修订按现在的样子保存，删除的内容也会留下，其余照常写；对不上的编号、注释、批注、页眉页脚和附带部件逐条修补或略去。存盘后的提示会写明是哪类修订、几处；编辑器和 `.qdoc` 文件里的修订不受影响。打开文件时，一条修订记录坏了，也不会连带丢掉其他记录。严格导出仍和以前一样报错。

- A Format shape panel sets a shape's or text box's fill, outline and shadow. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, patterns, outline width, dash, compound type and transparency, and the shadow's color, blur, distance and angle. All eleven standard dashes are kept when a document is saved, and drawn with the standard lengths.

  新增“形状格式”面板，可以设置形状和文本框的填充、轮廓和阴影。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，图案，轮廓的粗细、线型、复合类型和透明度，阴影的颜色、模糊、距离和角度。标准的 11 种线型保存后不再变成别的线型，虚线长度按标准绘制。

- Hosts can now import the Classic font library type with the shared document services. React and headless tools can use these service contracts without loading the Vue renderer's declarations.

  宿主可以通过 Classic 共享文档服务入口引用字体库类型。React 和无界面工具能直接使用这些服务契约，无需加载 Vue 渲染层的声明。

- Keep Classic history when switching renderers and use the same chart data editor, table positioning choices, review layout and block drag feedback in Vue and React. Keep the same review card mounted while typing into an inserted table, and apply decisions to all current members of the change. Restore OFD text editing, preserve fonts when updating annotations, return to the active PDF page after cancelling an edit, and follow spreadsheet formula references across multiple cells. Existing imports and plugin registrations continue to work.

  Classic 切换渲染方式时保留编辑历史。Vue 与 React 共用图表数据编辑、表格定位选项、审阅布局和块拖动反馈。在带修订的新表格里连续输入会保留同一张审阅卡片，接受和拒绝时处理组内全部改动。OFD 可重新接管文字，更新批注时保留字体。PDF 取消编辑后回到当前页，电子表格可以逐级追踪公式引用。原有导入路径和插件注册方式继续可用。

- Use the same file detection for Word imports in Vue and React, including legacy DOC files with a DOCX extension when a conversion worker is supplied. React workspaces gain shared toolbar commands and plugin contributions, a Classic outline and document status, and additional spreadsheet, presentation, PDF, OFD, Markdown and diagram controls.

  Vue 和 React 共用 Word 文件识别逻辑，接入转换 Worker 后也能打开误用 DOCX 后缀的旧版 DOC。React 工作区支持共享工具栏命令和插件扩展，补充了 Classic 大纲与文档状态，以及表格、演示、PDF、OFD、Markdown 和图形编辑工具。

- Use the same font catalog, signature and seal drafts, anchored overlay positioning and formula controls in Vue and React. The React font picker loads remote fonts on demand and supports managing custom sources.

  Vue 和 React 复用字体目录、签名与印章草稿、浮层定位及公式控件。React 字体选择器支持按需加载远程字体和管理自定义字体源。

- Classic shares font target and size commands across frameworks. The font library now uses the same localized labels, tab order, live counts and preview settings in Vue and React.

  Classic 在两个框架中共用字体目标和字号命令。Vue 与 React 的字体库统一了中英文文案、页签顺序、实时数量和预览设置。

- Use the same underline gallery, line spacing choices and mobile split-button behavior in both frameworks. Touch controls preserve their primary action when opening a menu.

  两个框架使用相同的下划线样式预览、行距选项和手机分组按钮规则。触屏展开菜单时仍可使用按钮的主操作。

- Keep imported Word hyperlinks in the document's theme color in Classic and OFD. Vue, React and headless document conversion share the same text formatting extensions.

  Classic 和 OFD 保留导入 Word 超链接的文档主题色。Vue、React 与无界面文档转换共用同一份文字格式扩展清单。

- Each toolbar and menu contribution now has one form. Product menu items and quick-toolbar controls (`toolbar-action-control`) take an `action`; `toolbar-control`, behavior-backed `menu-item` and the `mount`/`component` forms of `ribbon-widget` are removed, so ribbon widgets describe their controls with `toolbar`. `ClassicEditorMenuItemContribution` replaces `ClassicEditorActionMenuItemContribution`, and `ClassicEditorRenderContext.theme` is always present.

  工具栏和菜单的登记方式各只保留一种。产品菜单项与快捷工具栏控件（`toolbar-action-control`）都传 `action`；`toolbar-control`、用 behavior 登记的 `menu-item`，以及 `ribbon-widget` 的 `mount`/`component` 两种形式已删除，功能区复合控件统一用 `toolbar` 描述。`ClassicEditorActionMenuItemContribution` 改为 `ClassicEditorMenuItemContribution`，`ClassicEditorRenderContext.theme` 一定存在。

- The status bar names what is selected: the number of table cells, a picture, or an object. The React editor now also counts selected characters.

  状态栏会说明选中了什么：几个单元格、图片或对象。React 版选中文字时也显示字数。

- Pressing the text background button now shades the selected text light yellow right away. It used to start on “no color”, so the first press did nothing until a color was picked from the menu.

  第一次点“文字背景色”按钮就会给选中文字加上浅黄底色。此前按钮默认是“无颜色”，要先从菜单选过一次颜色才有反应。

- Underline and emphasis in the Text panel take one line each. The underline line shows the current style and color, and opens the list of styles with the line color.

  “文本”面板的下划线和着重号各占一行。下划线一行显示当前线型和颜色，点开后选择线型和线条颜色。

- Bottom sheets on phones say what leaving does: Done when changes already apply, Cancel when nothing has been written yet. Apply now sits beside Cancel at the bottom of the sheet. Toolbar entries can declare `dismissal`, and custom panels place their own confirming buttons with `QuireToolbarSheetActions`. `externalCancel` on the React document grid panel is removed.

  手机底部面板的按钮说明离开后会怎样：改动点了就生效时显示“完成”，还没有写入时显示“取消”；“应用”与“取消”并排放在面板底部。工具栏条目可用 `dismissal` 声明，自定义面板用 `QuireToolbarSheetActions` 放置确认按钮。React 文档网格面板的 `externalCancel` 已移除。

- WordArt fill, outline and shadow are set in the Text panel. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, outline width, dash and transparency, and the shadow's color, blur, distance and angle. Rectangular and path gradients are drawn as such instead of as radial ones.

  艺术字的填充、轮廓和阴影在“文本”面板设置。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，轮廓的粗细、线型和透明度，阴影的颜色、模糊、距离和角度。矩形和路径渐变按各自的样子绘制，不再画成径向渐变。

- Letters are kerned only where the document turns kerning on, adjacent full-width punctuation is squeezed only in kerned text, a line gives up at most 0.59 of a character to keep its last mark, and spaces beside Chinese text are half a character wide when the document balances full-width and half-width characters. Line breaks in imported Word documents move accordingly.

  只有文档开启了字距调整的文字才调整西文字距、挤压相邻全角标点；一行最多让出 0.59 个字宽来收进行末标点；文档开启“平衡全角半角字符宽度”时，中文旁的空格为半个汉字宽。导入的 Word 文档换行位置随之变化。

- Use the same Classic context menu layout for Vue and React. React can update or delete a table of contents, change wrapping, outlines and effects on the floating shape toolbar, rotate drawings and open table formulas from the selected object. Both frameworks offer Size under Layout on the floating toolbar, replacing the separate Shape format tab in React. Table actions retain their original target and ignore stale requests. Disabled commands show an explanation only when it adds information.

  Vue 和 React 共用 Classic 右键菜单的布局。React 支持从选中对象更新或删除目录、旋转图形和打开表格公式，可在形状浮动工具栏上调整环绕、轮廓和效果。两端都通过形状浮栏的“布局 → 大小”调整宽高，React 不再单列“形状格式”页签。表格操作始终指向原来的目标，目标失效后不执行。禁用的命令只在有额外说明时才显示第二行文字。

- Use the same signature and seal library in Classic for Vue and React. Place saved artwork at the caret, drag it into a document, or reserve a signing position on every page. Hosts can supply their own library through the React preset.

  Classic 的 Vue 和 React 版本共用签名与印章库。可以把保存的图样放到光标处、拖进文档，或在每一页预留盖章位置。React 预设支持传入宿主的图样库。

- Classic now shares table handles, cell alignment menus, section start options and East Asian paragraph settings across Vue and React. Table actions follow the row or column under the pointer and ignore stale targets.

  Classic 的 Vue 与 React 版本共用表格手柄、单元格对齐菜单、分节起始位置和段落中文排版设置。表格操作按指针所在行列执行，目标失效后不再修改文档。

## 0.4.0

### Patch Changes

- The QuireKit mark in the editor title bars now ends in a tapered nib instead of a tiny quill, draws its two inner lines solid in the outline colour with a lighter weight so they stay in one colour family under any theme, and centres both the lines inside the outline and the outline inside its box.

  编辑器标题栏的 QuireKit 标志右下角改为渐细的笔锋，替换原来的小羽毛；内部两条线改为与外框同色的实心细线，任何主题色下都不再显得分成两个色系；两条线在框内居中，外框在图标区域内居中。

- Add `resolveClassicEditorExtensions`, also exported from `@quirekit/classic-editor/headless`. It returns the extensions a Classic instance installs for the given preset, features, plugins and extensions, in mount order and without a DOM, so a collaboration server can build a room editor whose schema matches the browser.

  新增 `resolveClassicEditorExtensions`（也可从 `@quirekit/classic-editor/headless` 导入）：按挂载顺序、无需 DOM 解析出给定预设、功能、插件与扩展对应的扩展列表，协同服务端可据此建出与浏览器 schema 一致的房间编辑器。

- Classic can list and search local fonts in supported browsers after you allow access. The toolbar, text inspector and document font settings share the list. Font previews no longer scan the full list for each row.

  在支持的浏览器中授权后，可以在 Classic 工具栏、文本面板和文档字体设置中搜索并使用本机字体。各入口共用一份列表，显示字体预览时无需为每一项重新查找整个列表。

- The editing source embedded in a Classic PDF export now holds only what the pages show by default: tracked changes stay, while comments, hidden text and author properties are left out. Export › PDF document, keeping changes and comments writes the complete editing state; the `editableSource` option accepts `"visible"`, `"complete"` or `false`. `collectClassicHiddenTextRanges` lists hidden text with the same style inheritance the canvas paints with.

  Classic 导出 PDF 时附带的源文档默认只含页面上看得到的内容：修订保留，批注、隐藏文字和作者属性不带。“导出 › PDF 文档，保留修订和批注”写入完整编辑态；`editableSource` 选项可取 `"visible"`、`"complete"` 或 `false`。新增 `collectClassicHiddenTextRanges`，按画布同一套样式继承列出隐藏文字。

- When a host selects a new text range, closing the previous toolbar popup no longer pulls focus away from the next toolbar action. Keyboard users can apply a saved color or clear it with Space.

  宿主切换文本选区后，上一个工具栏浮层不再把焦点从下一个按钮拉回正文。现在可以用空格键应用上次选用的颜色或清除颜色。

- Restoring the original character width percentage on a full fitted heading brings back its DOCX width. Classic now labels this setting “Character width scale”. Repeated header and footer text boxes show each page’s number and center auto-sized labels using their actual width. A standalone page break at the bottom of a page no longer creates an extra blank page.

  选中整组定宽标题并将字宽百分比改回原值时，Classic 会恢复 DOCX 的原始定宽。设置名称改为“字符宽度缩放”。页眉页脚文本框按页显示页码，自动宽度的居中标签按实际内容对齐。页底独立的分页符不再额外产生空白页。

- Classic instances expose `workspaceViewport`, the scrolling element that holds the document pages, so overlays such as collaborator carets no longer look it up by an internal class name.

  Classic 实例新增 `workspaceViewport`，即承载文档页面的滚动容器；协作者光标等叠加层不必再按内部类名查找它。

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

- The Classic insert catalog and the AI model picker now use the shared search input. Composing text keeps the current results in place, and arrows and Enter select candidates without activating commands. Opening the model list directly focuses search, and Escape returns to the previous menu.

  Classic 插入面板与 AI 模型选择器统一使用组件库搜索框。输入法组字时保留当前结果，方向键和回车供选词使用，避免误执行命令。直接打开模型列表时焦点落在搜索框，按 Esc 返回上一级菜单。

- Block menus and paragraph controls now use the shared plain toolbar background. Classic also uses the shared icon styles for color and no-fill indicators, keeping custom themes consistent with the rest of the editor.

  块菜单与段落控件沿用组件库的透明工具栏背景。Classic 的颜色和无填充图标也统一使用组件库样式，便于自定义主题保持一致。

- On phones, AI conversations fill the visible screen and keep the composer above the keyboard. Return to the document to check a reference, then reopen the conversation with your draft and reading position intact. Responsive panels can stay open across orientation changes, and hidden Vue and React message lists preserve their reading position.

  手机上的 AI 对话占满可见屏幕，输入框跟随软键盘上沿。返回文档核对引用后，再打开对话可以接着阅读和编辑草稿。支持响应式布局的面板可以在旋转屏幕时保持打开，Vue 和 React 的消息列表在隐藏后都能保留阅读位置。

- On phones, mind maps, flowcharts, whiteboards, data views and text diagrams open in full-screen workspaces with persistent save controls. The spreadsheet function library and column options open from the bottom and let you return without losing the current search or selection. Narrow editors keep more room for the document, slide or drawing. This update also improves color-picker focus, custom table sizes, keyboard navigation for custom slide shows and English drawing controls.

  手机上的思维导图、流程图、白板、多维表格和文本绘图改为全屏编辑，保存或应用按钮保持可见。表格函数库和列选项从底部打开，返回时保留搜索内容或原选区。窄屏下为正文、幻灯片和画布留出更多空间，同时改进选色后回焦、自定义插表、放映列表键盘操作和英文绘图控件。

- The outline panel re-checks only the headings an edit touches, so typing in documents with many headings stays responsive.

  大纲面板只重新核对被编辑触及的标题，标题很多的文档中输入不再变慢。

- Open color pickers in a single bottom drawer on phones. The precision editor keeps a labeled path back to the palette. Panels with a title use a left chevron with an accessible name, and dialogs can place navigation before the title.

  手机选色从底部打开，快捷色板与精确选色共用一个面板。精确选色保留“返回快捷颜色”文字。有标题的面板用左折角图标返回并保留辅助名称，弹窗支持在标题前放置导航按钮。

- Comments and revisions stay readable on crowded pages. Cards are arranged per page and no longer make the document longer: when a page has no room, unselected items become one-line rows and the rest are counted as "N more on this page". The selected card lines up with its text, long threads scroll inside the card, and consecutive paragraphs deleted by one author share a card. Clicking text never scrolls the document, clicking a card scrolls only when its text is off screen, unsent replies stay open, and text that carries both a comment and a revision can be clicked again. Cards and lines also follow zoom changes.

  批注和修订很多时，页边栏仍然清楚好读。卡片按页排列，不再把文档撑长：一页放不下时，没选中的缩成一行，其余合计为“本页还有 N 条”。选中的卡片与正文对齐，很长的批注在卡片内滚动，同一作者连续删除的几段合成一张卡片。点正文时文档不滚动，点卡片只在正文不可见时才滚动，没发出的回复会一直保留，同时带批注和修订的文字也能点中。缩放后卡片和连线的位置保持正确。

- The review panel can now switch between the margin and a list that scrolls on its own, grouped by page, with revisions in headers and footers in a group at the end. Comments and revisions can be filtered by content, author, kind and status in either layout, and "Accept all" and "Reject all" in the list act on the filtered revisions after confirming how many there are, as one undo step. "N more on this page" opens the list at the right place. Revisions in headers and footers can be accepted or rejected, and on phones a newly selected card scrolls into view again.

  审阅面板可以在“页边”和“列表”之间切换：列表单独滚动、按页分组，页眉和页脚里的修订排在最后一组。两种显示方式都能按内容、作者、类型和状态筛选；列表里的“全部接受”“全部拒绝”只处理筛出来的修订，先确认条数，一次撤销即可恢复。点“本页还有 N 条”会打开列表并停在对应位置。页眉和页脚里的修订现在可以接受或拒绝；手机上选中另一条时，卡片会重新滚动到可见位置。

- Review marks beside wide paper now sit in a strip of their own, so the whole page can be scrolled into view and the caret never hides under them. Clicking marked text keeps its card fully visible near the edges of the window, and a change that spans pages shows its card beside the line you clicked. After you accept or reject a change opened from a mark, the next one is selected. Collapsed rows, formatting changes and the "more on this page" entry read more clearly, and the selected side of a segmented control stands out on light backgrounds. The outline no longer appears twice after loading with a dark theme.

  纸张较宽时，审阅标记单独占一条窄栏，整页都能滚动到可见位置，光标不会被标记挡住。在窗口边缘点击带批注或修订的文字时，卡片保持完整可见；跨页的修订会把卡片显示在所点的那一行旁边。从标记里接受或拒绝一条修订后，自动选中下一条。收起的单行、格式修订和“本页还有 N 条”更易读，分段控件在浅色背景上也能看清选中的一侧。深色主题下打开编辑器时，大纲不再重复显示。

- When the window has no room for the review panel beside the page, comments and revisions now show as small marks at the page edge instead of being pushed off screen. Marks that are close together become one with a count. Clicking a mark opens its cards over the document, and the list is one button away. The full panel returns when the window is wide enough, with anything typed kept. Right-side panels that scroll with the document can opt in with `marksWhenNarrow`.

  窗口放不下审阅侧栏时，批注和修订改为纸张边上的小标记，不再被挤到屏幕外。挨得近的几处合成一个并显示条数。点标记，卡片浮在正文上方；点顶部按钮可以打开列表。窗口变宽后恢复侧栏，已输入的内容保留。随文档滚动的右侧面板可以用 `marksWhenNarrow` 选择同样的做法。

- Clicking a ribbon tab no longer takes focus from the document, and opening paragraph settings from Line spacing → More…, the Paragraph… context menu item or a chart's paragraph button moves focus into the panel, as Word's dialogs take it. The Format pane toggle still leaves typing in the document.

  点击功能区选项卡不再夺走文档焦点；从“行距 → 其他…”、右键“段落…”或图表段落按钮打开段落设置时，焦点进入面板，与 Word 对话框一致。“格式设置”窗格开关仍让输入留在文档中。

- Editor UI now exposes framework-independent workspace and formatting helpers alongside shared Vue controls. Editors show the accepted document name after renaming. Classic keeps focus when you click a toolbar field again immediately after a command, and the presentation editor shows numeric font sizes in English. Inline color menus let you return to the palette and switch formats without losing the selected text in OFD.

  Editor UI 提供独立于框架的工作区与格式工具以及共享 Vue 控件。重命名后，标题显示编辑器实际接受的名称。Classic 执行命令后立即再次点击工具栏输入框时，焦点会留在该输入框。演示文稿编辑器的英文界面使用数字字号。内嵌颜色菜单支持返回快捷色板，OFD 中切换颜色格式时会保留文字选区。

- Classic now applies a table fill once when you finish picking a color. File language menus, password prompts, history filters and page settings share controls across editors. The OFD file menu stays open after editing text. The flowchart template picker groups categories in a dropdown, and outline and slide effects now show the current choice in a shared list or gallery.

  Classic 表格拖动选色时只在松手后写入一次。各编辑器共用语言菜单、打开密码弹窗、历史记录筛选和页面设置控件。OFD 编辑文字后打开文件菜单，焦点会留在菜单内。流程图模板分类收进下拉框，轮廓和演示稿效果通过列表或预设图库标明当前选项。

- The text settings panel shows the shared WordArt fill, outline and shadow when all selected text has the same effect, instead of showing Mixed.

  选中的文字艺术字效果相同时，文本设置面板会显示共同的填充、轮廓和阴影，不再显示“混合”。

- Choosing from a ribbon menu, list or panel, such as line spacing, paragraph style, numbering, font size or page orientation, now returns typing to the document, as running a ribbon command does after a task tab was clicked. A popup dismissed without a change still returns focus to its button, and focus a command hands to a dialog or panel stays there.

  在功能区的菜单、下拉列表或面板里做完选择（如行距、段落样式、编号、字号、纸张方向）后，光标回到文档可以直接继续输入；点过选项卡再执行命令也一样。没有做任何修改就关闭的弹层仍把焦点还给按钮，命令打开的对话框或面板保留焦点。

- Restored theme colors for error messages, keyboard focus rings and selected rows in Vue editors. The PPTX editor now highlights the current color and font schemes with the editor theme. Panels and previews use the shared theme’s borders, shadows and type styles. Signature previews keep their white background in both light and dark mode.

  修复 Vue 编辑器中错误提示、键盘焦点轮廓和选中行的颜色。PPTX 编辑器使用界面主题色标出当前配色方案和字体方案。面板和预览区改用公共主题的边框、阴影和文字样式，签名预览在明暗模式下均保持白底。

- Classic, the slide editor and qo now project letter outlines through WordArt envelopes and fit multiple rows together. Both editors offer all 40 transforms. Classic keeps unwrapped arches on one line and temporarily straightens the active text box so selection and typing follow the visible text.

  Classic、演示编辑器和 qo 现在按字形轮廓绘制艺术字，并统一适配多行变形。两个编辑器都可以选择 40 种变形。Classic 对不换行的拱形文字保留自然行宽，进入编辑时临时展平当前文本框，让选区和输入位置贴合文字。

## 0.3.3

### Patch Changes

- Stop bundling Vue in the default Classic entries, so Vue apps that use `/vue` together with Classic DOCX or Pro no longer render a blank editor with `Cannot read properties of null (reading 'ce')`. The default and `/vue` entries now share one build and import Vue from the host; `vue` is a required peer dependency. The DOCX README example now passes the default Word document.

  Classic 默认入口不再内置 Vue，Vue 应用同时使用 `/vue` 与 Classic DOCX 或 Pro 时，不会再出现编辑器空白并报 `Cannot read properties of null (reading 'ce')`。默认入口与 `/vue` 入口改为同一次构建、从宿主导入 Vue，`vue` 改为必需的 peer 依赖。DOCX README 示例补上默认 Word 文档。

- The font list always offers SimHei (黑体) and Arial. A listed font missing on this computer is marked Substitute with the font actually used to display it. The runtime gains `resolveFontFamily` for host font resolution.

  字体列表始终列出黑体和 Arial；本机缺少的字体标“替代”并写明实际显示用的字体。运行时新增 `resolveFontFamily`，用于查询本机实际使用的字体。

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

- Text draws Word's text fill, text outline and text shadow effects, including gradient and hollow WordArt text, in both Canvas and SVG, and keeps them through DOCX import and export. The text panel's new WordArt effects section sets the fill, outline and shadow of the selected text.

  文字按 Word 的方式绘制文本填充、文本轮廓和文字阴影效果，包括渐变艺术字和空心字，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。文字面板新增“艺术字效果”分组，可以设置所选文字的填充、轮廓和阴影。

## 0.3.2

### Patch Changes

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

- Classic can now remove only direct formatting, as Word's Ctrl+Space and Ctrl+Q do: the new `resetCharacterFormatting()` and `resetParagraphFormatting()` commands keep paragraph styles such as Heading 1, while Clear formatting still matches Word's Clear All Formatting. Both are bound to Ctrl+Space and Ctrl+Q and appear in the text context menu under Clear formatting.

  Classic 现在可以像 Word 的 Ctrl+Space 与 Ctrl+Q 一样只去掉直接格式：新命令 `resetCharacterFormatting()` 与 `resetParagraphFormatting()` 保留标题 1 等段落样式，“清除格式”仍对应 Word 的“清除所有格式”。两条命令绑定 Ctrl+Space 与 Ctrl+Q，并出现在文本右键菜单的“清除格式”子菜单中。

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- Import and export results list only records with a visible effect in the technical report, and an object kept without a preview is reported as an unavailable preview instead of a general request to check the file.

  导入导出结果的技术报告只列有实际影响的记录；没有预览的保留对象提示为“部分图像或预览不可用”，不再笼统提示“建议核对文件内容”。

- Applying inline code or changing a character style while tracking changes is now recorded as a formatting revision and round-trips through DOCX; in Classic, inline code combines with other formatting as Word's code style does.

  修订模式下套用行内代码或更换字符样式会记为格式修订，并能经 DOCX 往返；Classic 中的行内代码与 Word 的代码样式一样可以叠加其他格式。

## 0.1.0

### Patch Changes

- Show routine file outcomes in the Classic status area and keep recovery actions next to the document. Combine repeated compatibility notes into localized explanations, retain technical reports for support, and treat drawing identity repairs as routine import processing.

  在 Classic 状态区显示日常文件操作结果，在文档旁提供失败后的处理操作。将重复兼容记录合并为本地化说明，保留可复制的技术报告，并将绘图内部编号重分配作为常规导入处理。

- The Classic edit bar keeps its panel open when color, case and other commands return focus to the document, so the keyboard no longer replaces it; contributions can set `mobile: false` to stay off the edit bar, which paragraph settings now does; side panels opened on a phone take their full drawer width.

  Classic 编辑栏在颜色、大小写等命令把焦点还给正文时保持面板打开，不再被键盘顶掉；贡献可用 `mobile: false` 不进入编辑栏，段落“格式设置”已改为如此；手机上打开的侧栏恢复完整抽屉宽度。

- The Classic edit bar puts undo and redo in the top bar, lists pictures, tables and links first under Insert, fills its panels with the desktop ribbon controls, opens font and size choices from the bottom; contributions can set `mobileOrder` and an item-level `mobile` placement.

  Classic 编辑栏把撤销、重做放到顶栏，插入面板先列图片、表格、链接，面板沿用桌面控件外观并连续排满，字体与字号从底部弹出选择；贡献可声明 `mobileOrder` 与控件级的 `mobile` 归属。

- `@quirekit/classic-editor/headless` now exports `resolveClassicDocumentOutlineLevel`, which reads a node's outline level from the extensions' declarations, so exporters can build a document outline without mounting the editor.

  `@quirekit/classic-editor/headless` 新增导出 `resolveClassicDocumentOutlineLevel`：按各扩展的声明读取节点的大纲层级，导出程序无需挂载编辑器即可生成文档大纲。

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- After the outline is closed, a button at the top-left corner of the document brings it back, so reopening it no longer requires the View tab. The outline header now carries the matching collapse icon instead of a close mark.

  收起大纲后，文档左上角会出现一个按钮，点击即可重新显示大纲，不必再到“视图”页签里打开。大纲标题栏的关闭叉号也换成了与之成对的收起图标。

- On narrow screens Classic replaces its ribbon with the shared edit bar: Text, Paragraph and Insert open panels in the keyboard's place, every other task sits under More, and ribbon groups can declare `mobile: "text" | "paragraph"` to join a panel.

  窄屏下 Classic 用公共编辑栏取代功能区：文本、段落、插入打开的面板占用键盘的位置，其余页签放在“更多”里；功能区分组可用 `mobile: "text" | "paragraph"` 归入对应面板。

- On narrow screens, an open side panel now fully covers the document: the caret, touch handles and selection menus no longer show through it or take touches behind its dismiss layer.

  窄屏下打开侧边面板时会完整盖住正文：光标、触控拖柄和选区菜单不再透到面板上面，也不会隔着关闭遮罩接到触摸。

- Classic's OFD export gains an `editableSemantics` option. It writes the OFD editor's records for body paragraphs onto the saved package, so the QuireKit OFD editor opens the file as its own document: paragraphs, headings and paragraphs split across pages are recognized and can be edited, while every drawing stays byte-for-byte as exported. Documents with body content not yet covered get no records and the export report says why. With the option on, the paper is written to a background template as OFD intends, through the renderer's new `pageBackgroundTemplate` plan option. Fixed-layout frames now report each page's body rectangle, and the OFD editor exports `ofdFlowSourceSignature`.

  Classic 的 OFD 导出新增 `editableSemantics` 选项：在导出文件上写入 OFD 编辑器的正文段落记录，QuireKit OFD 编辑器会把它当作自己的文档打开，段落、标题和跨页段落都能识别和编辑，所有绘制对象与导出时逐字节一致。正文里有暂未覆盖的内容时不写记录，并在导出报告里说明原因。开启后，纸张按 OFD 的做法写入背景模板，由渲染器新增的计划选项 `pageBackgroundTemplate` 完成。固定版面帧现在会给出每页的版心矩形，OFD 编辑器导出了 `ofdFlowSourceSignature`。

- Classic's editable OFD exports now carry body tables that fit on one page as the OFD editor's tables: merged cells, cell fills and solid borders are kept, the borders and fills are redrawn the way the editor draws them, and each cell's text becomes an editable cell region, so the table can be typed into, have rows and columns inserted, and be undone in the OFD editor. Tables split over pages, cells aligned to the middle or bottom, and lists inside cells still leave the export without editing records, and the report says why. Classic's fixed-layout frame now also returns the root of its layout, and the OFD editor exports `normalizeOFDBorders` and `ofdTableRecordChange`.

  Classic 的可编辑 OFD 导出现在把一页之内的正文表格写成 OFD 编辑器的表格：保留合并单元格、单元格底色和实线边框，边框与底色按编辑器的画法重画，每个单元格的文字成为可编辑的单元格区域，在 OFD 编辑器里可以直接输入、插入行列并撤销。跨页的表格、垂直居中或底端对齐的单元格以及单元格里的列表，暂时仍整篇不写编辑记录，导出报告会说明原因。Classic 的固定版面帧同时返回排版树的根节点，OFD 编辑器导出了 `normalizeOFDBorders` 与 `ofdTableRecordChange`。

- Editable OFD exports now carry each body paragraph's page break before, keep with next, keep lines together and widow control settings, styles included, so a heading that starts a new page in Classic still does after the document is edited in the OFD editor. `@quirekit/classic-editor/headless` adds `createClassicEditorParagraphPaginationReader`, which reads a paragraph's effective pagination policy from the editor's layout profile.

  可编辑的 OFD 导出写入正文段落的段前分页、与下段同页、段中不分页和孤行控制（含样式继承），在 OFD 编辑器中编辑后，Classic 里另起一页的标题仍从新页开始。`@quirekit/classic-editor/headless` 新增 `createClassicEditorParagraphPaginationReader`，从编辑器的排版配置读出段落的有效分页设置。

- Complete the shared Classic OFD export pipeline with local table fallback, document grids, paragraph typography, caption directories and rendered pagination fields. Preserve unsupported content with specific diagnostics and keep right-aligned directory page numbers stable during editing.

  补齐 Classic OFD 的统一导出流程，支持逐表局部回退、文档网格、段落断行策略、题注目录及实际排版页码域。无法表达的内容按原样保留并给出具体说明，修复编辑时右对齐目录页码的浮点误差抖动。

- Typing in a long document no longer re-resolves the outline level of every paragraph in the section: the outline panel keeps each node's level and resolves only the edited paragraph. In a 6000-paragraph document this removes about 5 ms from every keystroke.

  在长文档里输入时，大纲面板不再对分节里的每个段落重新判断大纲级别：每个节点的级别会被保留，只解析被编辑的段落。6000 段的文档里每次按键少约 5 ms。

- Accept GIF, WebP, AVIF, BMP and SVG when inserting or replacing a picture in Classic. The picture preview plays GIFs and DOCX saves their original bytes. WebP, AVIF, BMP and SVG are stored as PNG with decoded transparency, and preview downloads use the stored format's file name.

  Classic 插入和替换图片支持 GIF、WebP、AVIF、BMP 和 SVG。GIF 在图片预览中播放，DOCX 保留原始动图。WebP、AVIF、BMP 和 SVG 转存为保留透明度的 PNG，预览下载使用对应存储格式的文件名。

- Move the page toward the start when the review rail would otherwise overflow, so a workspace wide enough for the page and the rail no longer scrolls horizontally. A workspace too narrow for both keeps the page centered.

  工作区放得下页面和审阅栏时，页面向左让位，不再出现横向滚动；确实放不下时页面保持居中。

- Align the two rows of the text-selection toolbar so they end at the same edge, and give the "Change Case" submenu its icon in the More menu.

  选区浮动工具栏的两行右侧对齐；“更多”菜单里的“更改大小写”补上图标。

- Keep the selected shape's toolbar clickable beside the block handle in Classic. Paste a copied shape next to the selected one, with its own editable text and a single undo step.

  Classic 选中形状时，工具栏和左侧块手柄各自保持可操作。粘贴会在所选形状旁生成带独立可编辑文字的副本，并可一次撤销。

- The Classic find and replace panel again carries its `qk-classic-search*` class names and `qk-classic-search-result-*` row ids beside the shared ones, through the new optional `legacyClassPrefix` of `EditorUISearchPanel`. Block insert search results without an icon show an empty slot again instead of the paragraph icon.

  Classic 查找替换面板重新带上 `qk-classic-search*` 类名和 `qk-classic-search-result-*` 行 ID（与公共类名并存），由 `EditorUISearchPanel` 新增的可选项 `legacyClassPrefix` 提供。块插入搜索中没有图标的条目恢复为空图标位，不再显示正文图标。

- Typing in the Classic editor no longer rerenders the task tabs, the zoom control, the title bar or the color buttons when nothing they show has changed, which shortens the work done on every keystroke.

  在 Classic 编辑器里输入文字时，任务页签、缩放控件、标题栏和颜色按钮在显示内容没有变化的情况下不再重新渲染，每次按键要做的工作更少。

- Show both collapsed sidebars as matching borderless icons on the ruler row, each naming what it reveals: the outline on the left, comments and revisions on the right. Sidebar panel contributions accept an optional `icon` for this control.

  收起的左右侧栏统一显示为标尺行两端的无边框图标，图标表明展开后的内容：左侧是大纲，右侧是批注与修订。侧栏面板贡献新增可选的 `icon` 字段。

- Media assets gain a `file` kind for opaque bytes of any type. Classic hosts that save such assets with the document can list `file` in `persistedKinds`; imported Word documents then keep embedded fonts and other preserved binaries in the asset repository instead of inside the document JSON, and export restores them unchanged. Hosts that do not declare it keep the current inline behavior.

  媒体资源新增 `file` 种类，承载任意类型的二进制。随文档保存这类资源的 Classic 宿主可在 `persistedKinds` 中声明 `file`，此后导入的 Word 文档会把内嵌字体等保留的二进制放进资源仓库而不是文档 JSON，导出时原样恢复。未声明的宿主保持现有的内联行为。

- Classic shows a placeholder page in the workspace while the document waits for its first layout, both when the page opens and while switching between Canvas and SVG, instead of an empty grey area. Switching to SVG no longer reflows the whole document twice afterwards, so the page responds right after the switch: SVG text measurement skips the inline-object placeholder character and keeps a cache as large as Canvas. Dragging or resizing a drawing in SVG keeps its image in the preview. `@quirekit/renderer` exports `QuireBrowserTextMetricsCache`.

  Classic 在文档等待第一次排版时，于工作区显示一张页面骨架，打开页面和在 Canvas 与 SVG 之间切换时都是如此，不再是一片空白的灰色区域。切换到 SVG 后不再紧接着整篇重排两次，切换完成即可正常操作：SVG 测宽跳过行内对象的占位字符，测宽缓存与 Canvas 一样大。在 SVG 下拖动或缩放绘图对象时，预览中的图片不再消失。`@quirekit/renderer` 导出 `QuireBrowserTextMetricsCache`。

- Add a dedicated `documentOutline` icon and use it for every outline entry, so the outline no longer shares the tree icon with mind maps. Quire Mind shows its own mind-map mark.

  新增专用的 `documentOutline` 大纲图标，所有大纲入口改用它，不再与思维导图共用树形图标；Quire Mind 的标识改用思维导图图标。

- Share popover sizing between Classic and the OFD editor. `EditorListPresetGallery` gains a `width` option (`compact` by default, `wide` for document toolbars) and the underline gallery ships the `qk-editor-underline-popup` surface width, replacing Classic-only rules. Word's highlighter palette moves to `@quirekit/renderer/text-decoration` and is re-exported unchanged by `@quirekit/extension-text-style`; the OFD editor exposes it as `ofdHighlightPaletteRows`.

  Classic 与 OFD 编辑器共用弹层尺寸。`EditorListPresetGallery` 新增 `width` 选项（默认 `compact`，文档工具栏用 `wide`），下划线图库提供 `qk-editor-underline-popup` 弹层宽度，取代仅 Classic 使用的样式规则。Word 荧光笔调色板移入 `@quirekit/renderer/text-decoration`，`@quirekit/extension-text-style` 原样再导出；OFD 编辑器以 `ofdHighlightPaletteRows` 提供。

- Share the block rail between editors: `@quirekit/editor-ui/vue/block-rail` now provides the plus and handle rail, the drag preview, the block type grid, the move and clipboard menu group and the searchable insert panel, and Classic uses them without visible changes.

  块操作条改为编辑器共用：`@quirekit/editor-ui/vue/block-rail` 提供加号与手柄、拖动浮签、块类型网格、移动与剪贴板菜单分组和可搜索的插入面板，Classic 改用这些组件，外观不变。

- OFD export can now embed every face the page mounts through `@font-face`, such as a Medium weight or Zhuque Fangsong, with `createClassicEditorOfdFontSourcesFromStylesheets`. Page faces also stand in for the document font names the editor substitutes them for, so a document asking for 仿宋 embeds the open Fangsong instead of a serif. When OFD draws text with a substitute face, characters follow that face's own widths within the laid-out run, so Latin text no longer spreads apart.

  OFD 导出可通过 `createClassicEditorOfdFontSourcesFromStylesheets` 嵌入页面用 `@font-face` 挂载的所有字体，如中等字重或朱雀仿宋。页面字体还会按编辑器的替代规则代替相应的文档字体名，因此要求“仿宋”的文档会嵌入开源仿宋而不是宋体。OFD 用替代字体绘制文字时，字符按该字体自身宽度在排版宽度内分布，西文不再被拉开。

- Exported DOCX files now carry the page numbers shown in the editor for page, page-count, section and page-reference fields, including table-of-contents page numbers, instead of empty results marked for refresh. Word no longer asks to update these fields on open, and declining keeps the page numbers. Layout snapshots expose the accepted page-dependent text, and the editor instance reads it with `readPaginationText`.

  导出的 DOCX 中，页码、总页数、节和页码引用域（含目录页码）写入编辑器当前显示的页码，不再是带刷新标记的空结果。Word 打开时不再因为这些域询问是否更新，选择“否”也能看到页码。排版快照提供已确认的分页文本，编辑器实例可通过 `readPaginationText` 读取。

- PDF and OFD exports now draw small capitals as the page does, with lowercase letters as capitals at the browser's reduced size, and PDF export synthesizes the bold or italic a face lacks, as the page and OFD export already do.

  PDF 与 OFD 导出现在按页面效果绘制小型大写，小写字母以浏览器的缩小字号画成大写；PDF 导出也会像页面和 OFD 导出一样，合成字体缺少的粗体或斜体。

- Render weights beyond regular and bold from font names. A weight face name such as `Noto Sans SC Light`, `Calibri Light` or `Noto Serif SC Black` falls back to its typographic family at that weight, so canvas measurement, painting and export use the light, medium, semibold or black face; bold on such a font goes one weight heavier. The document keeps the font name unchanged, and the Classic font list offers these weights for application-mounted families that declare them.

  文字可以按字体名呈现常规和加粗以外的字重。`Noto Sans SC Light`、`Calibri Light`、`Noto Serif SC Black` 这类字重字体名缺失时，按同一字族的对应字重绘制，画布量宽、绘制与导出都使用细体、中粗、半粗或特粗字面；这类字体再加粗时加重一档。文档中的字体名保持不变，Classic 字体下拉为声明了多字重的挂载字族列出这些字重。

- Drop caps, text frames and page borders can now be set in the editor. Insert > Drop cap drops or hangs the first letter of a paragraph with a chosen font, number of lines and distance, as Word and WPS do, and a hung letter now sits in the margin. The paragraph settings put paragraphs in a text frame and set its width, position, distance and wrapping. Page > Page borders draws a border around a section's pages with a chosen line, width, color, distance and pages.

  首字下沉、文本框架与页面边框现在可以在编辑器中设置。“插入 → 首字下沉”可像 Word 和 WPS 一样让段落首字下沉或悬挂，并选择字体、下沉行数和距正文，悬挂的首字现在位于页边距中。段落设置可将段落放入文本框架，并设置宽度、位置、距正文和环绕方式。“页面 → 页面边框”可为节的页面添加边框，并选择线型、宽度、颜色、距离和应用的页面。

- Importing a document no longer shows it in fallback fonts first and then reflows it. Import services can await `context.prepareDocument(document)` before committing; Classic uses it to load the web-font faces covering the document's text, within three seconds, so the first layout already measures with the final fonts. Views now relayout on a font `loadingdone` only when new faces actually finished loading, and `refreshFontMetrics({ relayout: false })` resets measurements without scheduling a relayout.

  导入文档时不再先用替代字体显示、再整篇重排。导入服务可以在提交前等待 `context.prepareDocument(document)`；Classic 借此在三秒内加载覆盖文档文字的网页字体，首次排版就用最终字体测量。视图收到字体 `loadingdone` 时，只有确实有新字体加载完成才重排；`refreshFontMetrics({ relayout: false })` 只重置测量、不安排重排。

- Selected pictures, shapes and text boxes share the editors' selection look: a thin outline in the theme colour, round white handles ringed in it, and a round rotate button with an arrow above the frame that turns the object freely. Object toolbars open above the rotate button so it stays within reach. Hosts colour the button through the new `buttonStrokeStyle` and `buttonIconStrokeStyle` object-selection roles, and chrome that opens above a drawing keeps clear of it with `quireDrawingRotationButtonReach` or a target's `controlClearance`.

  选中的图片、形状和文本框改用各编辑器统一的选中样式：主题色细边框、主题色描边的白色圆形手柄，以及框上方带箭头的圆形旋转按钮，可自由旋转对象。对象工具栏改在旋转按钮上方弹出，不再挡住按钮。宿主可通过新增的 `buttonStrokeStyle` 与 `buttonIconStrokeStyle` 选中颜色角色设置按钮颜色；在绘图上方弹出的界面可用 `quireDrawingRotationButtonReach` 或对象目标的 `controlClearance` 让开按钮。

- Reuse the shared SVG surface and bounded font outlines for OFD text, paths, decorations, and selection while preserving native transforms and clipping. Expose isolated outline and formatting entry points, and share searchable document-font fields with Classic. Retain control focus during font updates and restore the text selection when returning from settings after undo/redo. Keep controlled Combobox labels in sync when asynchronous selections update their values and options together.

  OFD 文字、路径、装饰与选区复用公共 SVG 绘制和有界字形轮廓缓存，保留原生变换及裁剪。提供独立的轮廓与格式控件入口，与 Classic 共用可搜索的文档字体字段；字体更新时保留设置控件焦点，撤销重做后关闭设置恢复原文字选区。受控 Combobox 在异步选择同时更新值和选项后保持正确标签。

- Preserve editable Word paragraphs, title roles, terminal page breaks and shared headers in OFD, including upright cropped header pictures. Carry over paragraph alignment and line-edge fitting, and keep fallback glyphs on the existing line grid when their ink fits.

  Word 转 OFD 保留可编辑段落、标题角色、段尾分页及共享页眉，支持保留轴对齐页眉图片的裁剪。按源段落的对齐和行边缘策略重排，回退字形能放进现有网格行时保持行高。

- Add the QuireKit document package (`.qdoc`): a zip holding a manifest, the document JSON and the raw bytes of every asset the document references, with no asset folder when there are none. `@quirekit/media` reads and writes packages without an editor, and Classic offers it next to QuireKit JSON in the import and export menus; importing gives every asset a fresh host identity and accepts the assets only after the document is written.

  新增 QuireKit 文档包（`.qdoc`）：一个 zip，包含清单、文档 JSON 和文档引用的全部资源原始字节，没有资源时不含资源目录。`@quirekit/media` 不依赖编辑器即可读写文档包；Classic 在导入、导出菜单中与 QuireKit JSON 并列提供。导入时每个资源使用宿主分配的新编号，文档写入成功后才接受这些资源。

- Opening a page with Classic no longer shows the document in substitute fonts and then reflows it. The editor loads the web fonts the initial document needs before its first layout, so the page appears once in its final fonts. Views accept `deferInitialRender` and expose `releaseInitialRender()` and `initialRenderPending`; geometry queries made before the release lay the document out at once. Fonts that load later only trigger a relayout when they belong to a family the layout has measured, so interface font previews no longer reflow the document. `@quirekit/renderer` exports `readQuireNormalLineHeightSamples` for hosts that preload fonts.

  打开 Classic 页面时，不再先用替代字体显示文档、再整篇重排。编辑器在第一次排版前加载初始文档需要的网页字体，页面直接以最终字体出现一次。视图新增 `deferInitialRender` 选项以及 `releaseInitialRender()` 与 `initialRenderPending`；解除前的几何查询会立即完成排版。之后才加载的字体只有属于排版测量过的字体家族时才触发重排，界面里的字体预览不再让文档重排。`@quirekit/renderer` 导出 `readQuireNormalLineHeightSamples`，供预加载字体的宿主使用。

- After switching between Canvas and SVG, the page no longer flashes at the left edge before moving to the center. A freshly mounted shell keeps the placeholder page until the paper is first centered, and the placeholder no longer intercepts pointer events.

  在 Canvas 与 SVG 之间切换后，页面不再先闪到左侧再回到中间。新建的壳层在纸张第一次居中前保持显示页面骨架，骨架层也不再拦截指针事件。

- Pictures whose content cannot be displayed now show a designed placeholder that states the reason — the image file is missing, its format is not supported, or it could not be read — in the interface language, instead of a gray "preserved object" box. Imported Word pictures keep their size, position and description; images that fail to load at run time use the same placeholder, and PDF export draws it without a caption. Image commands gain an optional `unavailable` reason, and hosts can supply their own captions through `unavailableImageCopy`.

  无法显示内容的图片现在显示专门设计的默认图，并按界面语言说明原因：图片资源缺失、图片格式不受支持或图片无法读取，不再是写着“已保留的对象”的灰框。导入的 Word 图片保留原尺寸、位置与描述；运行时加载失败的图片使用同一默认图，PDF 导出画不带文字的默认图。图片命令新增可选的 `unavailable` 原因，宿主可通过 `unavailableImageCopy` 提供自己的文案。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

- Text can be raised or lowered by a number of points, as Word's Font › Position does: the value is read from and written to DOCX, the run is drawn at the offset and a large raise or lowering makes room in the line, the Text panel offers a Position field, and tracked formatting changes record and describe it.

  文字支持按磅提升或降低，与 Word“字体 → 位置”一致：DOCX 读写该设置，绘制时按偏移移动文字，偏移较大时行高随之增加；文本面板提供“位置”输入，格式修订会记录并在审阅中显示。

## 0.0.3

## 0.0.2

### Patch Changes

- Expose existing contribution augmentation and render contracts through the Classic headless entry. Make Word layout consume that contract as a declared production type dependency so declaration builds retain the external headless types without bundling product components. Layout runtime behavior is unchanged.

  从 Classic 无界面入口公开既有贡献模块扩充和渲染合同。Word 排版装配通过已声明的生产类型依赖消费该入口，使声明构建保留外部无界面类型而不打包产品组件；排版运行时行为保持一致。

- The default media service gives each new asset a random id (`classic-image-<uuid>`) instead of a per-editor counter, so two people inserting pictures into one shared document no longer produce the same asset id.

  默认媒体服务为新资源生成随机 id（`classic-image-<uuid>`），不再使用编辑器内的计数，两人在同一份共享文档中插入图片时不会再得到相同的资源 id。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

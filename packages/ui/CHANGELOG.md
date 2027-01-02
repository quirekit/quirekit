# @quirekit/ui

## 0.5.4

### Patch Changes

- Redraw the block document file icon as a letter Q whose tail is a pen nib, and give an embedded block editor the same 44px header as the other editors. The assistant icon now uses the QuireKit mark as a face instead of a generic robot.

  重画块编辑文档的文件图标，改为带笔尖尾巴的字母 Q；嵌入使用时，块编辑器的顶栏与其他编辑器同高（44px）。AI 助手图标改用由 QuireKit 标志变化而来的小脸，不再用通用的机器人。

- The "Back to latest" button of the AI chat message list takes a row of its own under the messages instead of covering their text. In very short panels it stays in the side channel reserved for it.

  AI 对话消息列表里的“回到底部”按钮在消息下方单独占一行，不再挡住文字；特别矮的面板里仍放在右侧预留的位置。

- Add `QuireTour`, a guided tour that dims the page and leaves one element uncovered with an explanation next to it. A step can wait for the reader to use the uncovered control, for a panel to open, or for a moment so the last result can be seen.

  新增操作引导 `QuireTour`：整页压暗，只亮出当前要用的一处，旁边写明要做什么。可以等用户点了亮着的控件再往下走，也会等窗口打开，或先停一会儿让人看清刚才的变化。

- `QuireJsonViewer` opens and closes objects and arrays with buttons that report their expanded state, instead of the browser's `details` element.

  `QuireJsonViewer` 改用按钮展开和收起对象、数组，并标明是否展开，不再使用浏览器自带的 `details` 标签。

- Mind map labels can be coloured. Click the dot on a label to choose red, orange, yellow, green, blue or purple, or any other colour with the colour picker; every topic with the same label changes together, and the default stays grey. Label text turns dark on light colours. Maps with coloured labels are saved as document version 10, which earlier releases cannot open. TagsInput gains an `itemStart` slot (`renderItemStart` in React) for content before the tag text.

  思维导图的标签可以设置颜色。点标签上的圆点，选红、橙、黄、绿、蓝、紫，或用取色器选任意颜色，全图相同的标签一起变色，默认仍是灰色。选浅色时标签文字自动变深。设过标签颜色的导图保存为文档版本 10，旧版本无法打开。TagsInput 新增 `itemStart` 插槽（React 为 `renderItemStart`），用来在标签文字前放内容。

- Notices stay usable while a dialog, drawer, modal popover or image preview is open: screen readers can read them, and Tab moves from the last control of the dialog to the notice's buttons and back. The Vue `QuireDialogRoot` also accepts `persistentElements` for other elements outside the dialog that should stay usable.

  对话框、抽屉、模态气泡和图片预览打开时，页面上的提示仍可使用：读屏软件能读到，按 Tab 可以从对话框最后一个控件走到提示里的按钮，再走回来。Vue 的 `QuireDialogRoot` 另外支持 `persistentElements`，用来指定对话框外仍要能用的其他元素。

## 0.5.3

## 0.5.2

### Patch Changes

- Keep notifications that carry an action, such as undo, on screen for eight seconds. A success notification used to close after two, before the button could be reached. An explicit `duration` still wins.

  带操作按钮的通知（例如“撤销”）默认停留八秒。成功通知原来两秒就关闭，来不及点按钮。自己设置的 `duration` 仍然优先。

## 0.5.1

### Patch Changes

- The comment and revision panel beside the paper now stays open with the AI assistant and keeps its filters, selection and drafts when the assistant opens or closes. It is always 340 pixels wide; when the window is too narrow the workspace scrolls sideways, and choosing an item brings the panel into view. The narrow-window marker strip is removed. The outline can be resized by dragging its edge or with the arrow keys, double-click restores the default width, and the chosen width is remembered.

  纸张旁的批注与修订面板现在可以和 AI 助手同时打开，开关助手不会改变它的筛选、选中项和草稿。面板固定 340 像素宽，窗口不够宽时工作区横向滚动，点选条目会把面板滚入视野；窄窗口下的标记条已移除。大纲可以拖动边缘或用方向键调整宽度，双击恢复默认，所选宽度会被记住。

- Menus, selects, comboboxes, color pickers and popovers opened inside another overlay now appear above it in Vue and React, whatever order they mount in. A popover opened from a menu item stays open when that menu closes, Escape closes only the submenu, and a closing menu no longer takes focus back from the editor or dialog a command moved to. Requires Ark UI 5.40.3 or later. Field errors are now referenced through `aria-describedby`.

  在其他浮层里打开的菜单、选择列表、搜索选择、颜色选择和气泡会始终显示在上层，Vue 与 React 一致，不受挂载顺序影响。从菜单项打开的气泡不再随菜单一起关闭；Escape 只关闭当前子菜单；命令把焦点交给编辑器或对话框后，菜单关闭时不会再抢回。需要 Ark UI 5.40.3 或以上版本。字段的错误说明改由 `aria-describedby` 关联。

- Tabs can be closed in Vue and React. Set `closable` on an item to show a close button; middle click and Delete also request closing, and the neighbouring tab takes over once you remove the item. File icons now cover block documents, mind maps and whiteboards. Notes, sticky notes and notes pages have their own icons across the editors; the former notebook names still resolve to them.

  Vue 与 React 的页签支持关闭。给页签设置 `closable` 即显示关闭按钮，也可以用鼠标中键或 Delete 键关闭；移除该项后由相邻页签接替选中。文件图标新增块编辑文档、思维导图和白板三类。各编辑器的注释、便签和备注页换用各自的图标，原来的 notebook 名称仍可使用。

## 0.5.0

### Patch Changes

- The assistant panel shows less noise and explains more. Compactions leave a marker that opens to the summary, the requests and the plan kept, with sizes before and after. Thinking, reading and editing steps share one line with their total time, while failed steps stay visible. Inserting a section counts as one change instead of also listing every renumbered section. A review that closed without a decision says whether its edits were written and what to do next. The header keeps the title, a new conversation and one menu; files, answer preferences, and context and usage have their own dialogs.

  AI 助手面板更简洁，也把结果说得更清楚。压缩后会留下标记，展开可看摘要、保留的原话和计划，并显示压缩前后大小。思考、读取和修改合并成一行并显示总用时，失败的步骤仍单独显示。新增一节只算一处修改，不再把后面重新编号的节也算进去。未经决定就关闭的审阅会说明修改有没有写入、接下来怎么做。顶栏只留标题、新对话和一个菜单，对话资料、回答偏好、上下文与用量各有自己的对话框。

- Reviews of assistant edits list a section it inserted, together with the empty paragraph that comes with it; before, such a section could be missing from the card. A compaction marker opens to your own words and the plan first, then a summary in your language without internal paragraph ids. Starting a compaction scrolls to its progress. While the assistant waits for your answer it says so, step titles are no longer cut short by a long status, and links to edited places always have a readable label.

  审阅 AI 的修改时，会列出它新增的一节，随节带来的空段落并入同一处；此前这一节可能不出现在卡片里。展开压缩标记，先看到你的原话和计划，再看到用你的语言写的摘要，不再出现内部段落编号。开始压缩时会滚到进度处。AI 等你回答时会明说，步骤标题不再被较长的状态挤短，修改位置的链接都有可读的名称。

- Plain text in the details of a chat tool now wraps, so a line can be read without scrolling sideways. JSON and other code keeps its lines. The copy button no longer covers the end of wrapped code.

  对话中工具详情里的普通文字会自动换行，不用左右滚动就能读完一行；JSON 等代码保持原行。复制按钮不再压住换行内容的行尾。

- React Classic now supports the same document block handles and keyboard menu as Vue. Drag blocks, change heading styles, move or insert content and undo changes. Both menus use the document’s style registry, bilingual insert search and selection rules for captions and comments. Opening a nested picker over the mouse pointer with the keyboard keeps its parent menus open.

  React Classic 支持与 Vue 相同的正文块手柄和快捷键菜单，可拖动块、切换标题样式、移动或插入内容并撤销操作。两端共用文档样式注册表、双语插入搜索，以及题注和批注的选区判断。用键盘打开多级选择器时，即使新面板盖住鼠标位置，父菜单也会保持打开。

- Deleting text now removes the comments it fully contained, as Word does: a comment goes with its replies once every anchor is deleted, one undo brings it back, and cut and paste, partial deletion, tracked deletion until accepted and comments imported without anchors keep it. Deleting a section also removes the headers and footers only it used, so select-all delete no longer leaves hidden header text behind for proofing. The status bar word count leaves out headers, footers and comments. A confirmation dialog opened from a menu item no longer closes as the menu closes, so deleting a comment works again after a cancelled first attempt.

  删除正文时会像 Word 一样移除被完全删掉的批注：一条批注的锚点全部删除后，批注连同回复一起移除，一次撤销即可恢复；剪切后粘贴、只删一部分、修订模式下的删除（接受前）以及导入时就没有锚点的批注都会保留。删除一节时也会移除只有该节使用的页眉页脚，全选删除后不再留下看不见的页眉文字被校对。状态栏字数不再计入页眉、页脚和批注。从菜单项打开的确认框不会再随菜单关闭而一起关掉，取消过一次后再删除批注也能正常弹出确认。

- Tapping a command in Safari now runs it once and keeps the search field focused while the list stays open.

  在 Safari 中轻点命令即可执行一次，列表保持打开时搜索框仍有焦点。

- Comment drafts without quoted text no longer reserve an empty card body in Vue. The composer now has the same spacing in both frameworks.

  Vue 的批注草稿在没有引用内容时不再保留空白卡片正文，两端输入区的间距保持一致。

- The content-control menu lists short names, and its three display choices are one row, "Control display", that shows the current choice. Pick one and the menu closes. "Block rich-text" is now "Rich-text paragraph"; screen readers, dialogs and errors keep the full names. `QuireCommandList` rows accept `accessibleLabel`, `value` and `children`: options open beside the row on a wide layout and replace the list, with a way back, on a phone.

  内容控件菜单改用短名，三项显示设置收成一行“控件显示”，行尾写着当前选项，选中即生效并关闭菜单。“块级富文本”改叫“整段富文本”；读屏、对话框和出错提示仍用全称。`QuireCommandList` 的条目可用 `accessibleLabel`、`value` 和 `children`：下一级选项在宽屏从旁边弹出，在手机上原处换页并可返回。

- Outline menus, popovers and select lists faintly in dark themes so they stand out from dialogs of the same color. Switching the Classic editor to dark now applies the dark shadows as well.

  深色主题的菜单、气泡和选择列表带一圈浅边，叠在同色对话框上时也能看清范围；Classic 编辑器切换到深色时同步使用深色投影。

- Keep Vue and React drawers open when iPhone Mirroring sends an off-screen mouse press before a tap inside the drawer. Tapping the backdrop still closes dismissible drawers. Stabilize the mobile Font Hub layout when editing a tested source address.

  修复 iPhone 镜像在触摸前发送屏幕外鼠标事件，导致点按面板内控件时 Vue 和 React 抽屉意外关闭的问题。允许点击遮罩关闭的抽屉仍可正常关闭。修复移动端字体中心重新编辑已测试的字体源地址时面板高度跳动的问题。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Fields now show a light gray on screen: under the pointer, one step darker while the caret or selection is inside, or always. Choose When selected, Always or Never in View → Field shading; the choice is kept per browser, and the shading is never printed, exported, saved, undone or shared with collaborators.

  域现在会在屏幕上显示浅灰底纹：鼠标移到域上时出现，光标或选区在域里时深一档，也可设为始终显示。在“视图 → 域底纹”中可选“选中时显示”“始终显示”或“不显示”，选择按浏览器保存；底纹不会打印、导出、保存，也不进撤销，不发给协作者。

- The format painter stays on after a click that changes no text, instead of being used up by a click on blank space; the next selection still gets the format. Trees no longer fade the text color of the selected row, so scrolling never shows two outline headings highlighted at once.

  点空白处或只移动光标时，格式刷不再被用掉，下一次选中文字仍会刷上格式。树形列表的选中文字不再做颜色渐变，滚动时大纲不会出现两项同时变蓝。

- Changing the active tab from another control now scrolls the tab list horizontally to reveal it without moving the surrounding page.

  从其他控件切换选项卡时，标签列表会横向滚动到当前选项，外层页面的位置保持不变。

- Submenus opened with a pointer now highlight their first available command in React, so pressing Enter works immediately. Vue and React skip disabled entries and commands belonging to a nested menu when choosing the initial highlight.

  在 React 中用鼠标打开子菜单后，首个可用操作会自动高亮，按回车就能执行。Vue 与 React 选择初始高亮项时都会跳过禁用项和下级菜单中的操作。

- Mind map menus open from the bottom on narrow screens. Toolbars in both frameworks now account for fractional button widths when reserving space for more actions.

  思维导图菜单在窄屏下从底部弹出。两端工具栏在预留更多操作的位置时，都计入按钮宽度的小数部分。

- Vue number inputs now expose the confirmed number and its formatted text on Enter and blur, so controls can apply a value without parsing a translated unit.

  Vue 数字输入框在按回车或失焦时提供确认的数值和格式化文本，业务控件无需再从带单位的文本中解析数字。

- Every command in the Classic editor now has an icon of its own, the same one in the toolbar, menus, floating bars and phone panels. Phonetic guide, enclosed characters, drop cap, AutoCorrect, paste as text, cell shading, page background, margins, document grid, page number, page borders, text box and content controls have new drawings; the paint bucket stays with text background, the ruler with the ruler and the translation sign with the interface language. Section breaks, table AutoFit, shape and proofing rows that stood beside rows with icons have one too. Context menu contributions accept `submenuIcon` for the row that opens a submenu.

  Classic 编辑器里每个命令都有自己的图标，工具栏、菜单、浮条和手机面板用同一个。拼音指南、带圈字符、首字下沉、自动更正、只保留文本、单元格底纹、页面背景、页边距、文档网格、页码、页面边框、文本框和内容控件换了新图形；油漆桶只表示文字背景色，直尺只表示标尺，翻译图标只表示界面语言。分节符、表格自动调整、图形和校对菜单里原来空着的几行也补上了图标。右键菜单扩展可用 `submenuIcon` 设定打开子菜单那一行的图标。

- Toolbar toggles can now close the overflow panel with an explicit `overlayProps.closeOnSelect` handoff. Other toggles stay open for further adjustments.

  工具栏开关项可通过 `overlayProps.closeOnSelect` 明确指定操作后收起更多面板。其他开关仍可在面板内连续调整。

- Use the same Word field forms, paste diagnostics, JSON resources, review labels and PDF comparison in Vue and React. React projects can install these editors without Vue. Vue consumers of the UI entry should provide Vue and Ark UI Vue.

  Vue 和 React 共用 Word 域表单、粘贴诊断、JSON 资源处理、审阅标签和 PDF 对比。React 项目可独立安装编辑器。使用 Vue 组件入口时请提供 Vue 和 Ark UI Vue。

- Use the same paragraph controls, tab stops and preview in Classic for both frameworks. React consumers can load the shared editor services without installing Vue, and subscribed controls now clear a disposed document. Vue hosts using the Vue entry points should provide Vue as a peer dependency.

  Classic 两端共用段落控件、制表位和预览。React 应用可以在未安装 Vue 的情况下加载共享编辑服务，销毁文档后订阅控件会清空旧内容。使用 Vue 入口的宿主请提供 Vue 对等依赖。

- Shortcuts read the same everywhere: `⌘⇧S` on a Mac, `Ctrl+Shift+S` elsewhere. `QuireKbd`, menus and tooltips share the rule, and `Mod` stands for the platform's command key. In Classic, alignment buttons and ⌘L / ⌘R now name and use the side of the page in right-to-left paragraphs too. Page background swatches have color names, the breaks menu says which group inserts a break and which changes where the current section starts, and "Distribute columns" and "Same as previous" are used throughout.

  快捷键写法统一：Mac 用 `⌘⇧S`，其他系统用 `Ctrl+Shift+S`；`QuireKbd`、菜单和提示共用同一规则，`Mod` 代表平台命令键。Classic 里从右到左的段落，对齐按钮和 ⌘L、⌘R 也按页面左右命名和生效。页面背景色块有了颜色名称，“分页”菜单写清哪组是插入分节符、哪组是修改本节起始位置，“平均分布各列”“与上一节相同”全部统一。

- Menus opened at the pointer, such as context menus, now use all the free height of the window and scroll only when they cannot fit, and pressing Escape returns focus to where it was before the menu opened, so the caret and selection stay put.

  在指针处打开的菜单（如右键菜单）会用满窗口里的空余高度，放不下时才滚动；按 Esc 关闭后焦点回到打开前的位置，光标和选区不变。

- Use the same tab definitions and popup presentation for presentation ribbons and selection tools. Toolbar galleries can now apply their own menu spacing without a competing inline padding rule.

  演示文稿共用功能区页签定义和选区工具栏的弹层展示逻辑。自定义工具面板可直接使用菜单间距，避免行内样式覆盖组件设置。

- Vue and React now share custom slide show editing, slide order and rename validation. React reports duplicate names, preserves text composition and supports double-clicking a checkbox label to add a slide. Vue consumers can bundle the form controls without installing additional developer tools.

  Vue 与 React 共用自定义放映编辑、页序管理和重命名校验。React 会提示名称重复，在输入法选词时保留输入框，并支持双击复选框标签添加幻灯片。Vue 项目打包表单控件时无需另装开发工具。

- A quick touch or scroll no longer opens a context menu after release. Long presses in Vue and React now target the same row as a right click.

  触屏轻点或滚动后不再延迟弹出上下文菜单。Vue 与 React 长按时均对准右键点击会选中的同一行。

- The review tools use one counter such as "Change 2 of 6" to show where you are and to switch between changes and comments. While changes are tracked, the status bar says so on every ribbon tab, and clicking it shows the switch. Radio rows in menus can show a short suffix. Hosts can open a ribbon tab with `revealClassicEditorRibbonTab`.

  审阅工具用一个计数下拉（例如“第 2 / 6 处修订”）显示当前位置，并在修订和批注之间切换。开启修订后，任何页签的状态栏都会显示“正在修订”，点击可找到开关。菜单的单选行可以显示简短附加文字。宿主可以用 `revealClassicEditorRibbonTab` 打开指定页签。

- The Home, Insert, Page and View tabs of the Classic editor show their common tools in one row and keep the rest in a labelled "More" menu, in the same order in Vue and React. Contents, captions, bookmarks and notes share a References menu, page and section breaks share a Breaks menu, paper orientation and size share one panel, and invisible characters, hidden text, bookmarks and field shading share Show marks. Edit note and Return to reference are in the context menu, and Document properties is in the ☰ menu. Font scope, superscript, subscript, text background color and distributed alignment stand in the Home row beside a narrower font box. On a narrower window the less used tools move into "More" first and the others follow from right to left; the ribbon no longer scrolls sideways, and the `shell.ribbonOverflow` option is removed. Watermark, paragraph shading and the note commands have their own icons. Plugin buttons stay beside "More" by default or go straight into it with `collapse: "always"`; `addRibbonLayouts` sets the order of a tab, and its `collapseFirst` lists what leaves the row first. The Toolbar component gains `overflow="menu"` and `collapse: "first"`.

  Classic 编辑器的开始、插入、页面、视图四个页签把常用工具放在一行，其余收进带文字的“更多”菜单，Vue 与 React 次序一致。目录、题注、书签和注释合成“引用”，分页符和分节符合成“分页”，纸张方向和大小在同一个面板，不可见字符、隐藏文字、书签和域底纹合成“显示标记”。“编辑注释”“返回引用”在右键菜单，“文档属性”在 ☰ 菜单。“开始”平铺字体应用到、上标、下标、文字背景色和分散对齐，字体框改窄。窗口变窄时较少用的几项先收进“更多”，其余从右往左收，工具栏不再左右滚动，`shell.ribbonOverflow` 选项已删除。水印、段落底纹和注释命令有了各自的图标。插件按钮默认放在“更多”旁边，也可用 `collapse: "always"` 直接放进去；`addRibbonLayouts` 可设定页签次序，其中 `collapseFirst` 写明哪些先收。Toolbar 组件新增 `overflow="menu"` 和 `collapse: "first"`。

- Vue and React now apply the same editing rules for read-only search, comments, authorization, document fields, page orientation, diagram playback and Markdown insertion. OFD indent controls work in React. Both hosts share guards for PDF text movement, slide history and transitions, worksheet visibility, pivot fields and print settings. Existing imports and plugin entry points remain available.

  Vue 和 React 统一了只读查找、评论、授权、文档域、页面方向、流程图播放和 Markdown 插入规则。修复 React 版 OFD 缩进按钮不生效的问题。两端共用 PDF 文字移动、幻灯片历史与切换、工作表可见性、透视表字段和打印设置的操作条件。保留原有导入路径与插件入口。

- Use the same underline gallery, line spacing choices and mobile split-button behavior in both frameworks. Touch controls preserve their primary action when opening a menu.

  两个框架使用相同的下划线样式预览、行距选项和手机分组按钮规则。触屏展开菜单时仍可使用按钮的主操作。

- Toolbar and menu separators no longer reuse action keys. Repeated tab changes preserve the intended controls, spacing and overflow calculations in both frameworks.

  工具栏和菜单的分隔符使用独立的渲染标识。两个框架反复切换选项卡后都会保留正确的控件、间距与溢出计算。

- Bottom sheets on phones say what leaving does: Done when changes already apply, Cancel when nothing has been written yet. Apply now sits beside Cancel at the bottom of the sheet. Toolbar entries can declare `dismissal`, and custom panels place their own confirming buttons with `QuireToolbarSheetActions`. `externalCancel` on the React document grid panel is removed.

  手机底部面板的按钮说明离开后会怎样：改动点了就生效时显示“完成”，还没有写入时显示“取消”；“应用”与“取消”并排放在面板底部。工具栏条目可用 `dismissal` 声明，自定义面板用 `QuireToolbarSheetActions` 放置确认按钮。React 文档网格面板的 `externalCancel` 已移除。

- Tooltips removed in the same update that mounted them, such as buttons a toolbar folds away while it opens, no longer stay subscribed to the page-wide tooltip store. Each one kept the whole editor it belonged to in memory, so switching between documents used more memory every time.

  提示气泡在挂载的同一次更新里被移除时（例如工具栏打开时收进“更多”的按钮），不再残留对全局提示状态的订阅。以前每残留一个就会把所在的整个编辑器留在内存里，反复切换文档时内存持续增长。

- Neutral and primary soft buttons in the dark theme are one step lighter, so they no longer blend into the background of menus, popovers and panels.

  深色主题下中性和主色的浅底按钮提亮一级，不再与菜单、浮层和面板的底色融在一起。

- The selected white swatch in the color palette now shows its selection ring in the strong border color, so it stays visible on a light panel.

  颜色面板里选中白色色块时，选中外圈改用强边框色，在浅色面板上也看得见。

- Swipe or use the arrows to browse whiteboard properties on one row. Collapse the row to the screen edge to keep drawing. Move a lasso selection from anywhere inside the loop, including gaps between strokes. Adjust the size of either eraser. Scrolling a nearby toolbar no longer cancels a long press on the canvas.

  白板属性栏在窄屏上保持单行，可横滑、点箭头翻页或收至右侧。套索圈选后，拖动圈内空白也能移动选区。对象和像素橡皮擦都能调大小。旁边的工具栏滚动时，画布上的长按仍然有效。

- WordArt fill, outline and shadow are set in the Text panel. Each is one line that shows the current value and opens its settings: gradient stops, type, angle or starting point, a preset for each theme color of the document, outline width, dash and transparency, and the shadow's color, blur, distance and angle. Rectangular and path gradients are drawn as such instead of as radial ones.

  艺术字的填充、轮廓和阴影在“文本”面板设置。每项一行，显示当前值，点开后设置：渐变的色标、类型、角度或起点，每个文档主题色一个预设，轮廓的粗细、线型和透明度，阴影的颜色、模糊、距离和角度。矩形和路径渐变按各自的样子绘制，不再画成径向渐变。

## 0.4.0

### Patch Changes

- Align close icons with panel headings and the content edge in Vue and React. Dialogs, drawers, popovers and pickers keep a generous invisible hit area without adding padding around the icon.

  Vue 和 React 的弹窗、抽屉、浮层和选择面板统一将关闭图标与标题及内容边线对齐。图标去掉额外内边距，保留透明点击区。

- Vue and React attachments keep short version labels and extensions visible when space allows while preserving the full name for copying. Statistic can reserve space for a changing count with `reserveValue` so the unit stays in place as digits or separators appear.

  Vue 和 React 的附件在空间允许时保留短版本号和扩展名，复制时仍能得到完整文件名。Statistic 可通过 `reserveValue` 为动态计数预留宽度，减少位数变化或出现分组符时单位的移动。

- Avatar fallbacks for single-word Latin names such as account names now show the first letter instead of the last two characters, so a name like "HQLegal-03" reads "H" rather than "03"; Chinese, Japanese and Korean names keep their last two characters.

  头像在单个拉丁词名称（如账号名）上改为显示首字母，不再取末两个字符，“HQLegal-03”显示“H”而非“03”；中日韩姓名仍取末两字。

- Center the previous and next arrows in square Carousel icon buttons for horizontal and vertical slides, including right-to-left navigation.

  Carousel 的上一页和下一页改用方形图标按钮，让横向、纵向和从右到左布局中的箭头保持居中。

- Show Cascader levels as aligned columns in one panel instead of separate floating cards. Columns keep a fixed width and height and scroll on their own, opening a saved value scrolls every column to its path, and search results use the whole panel. The panel moves as a whole near screen edges. Below 768px it shows one level at a time with a return button.

  级联选择的各级改为同一面板里并排的列，不再是逐级浮动卡片。列宽和高度固定，各列单独滚动；打开已有值时每一列都会滚动到选中路径，搜索结果占满整个面板。靠近屏幕边缘时面板整体移动。视口宽度低于 768px 时一次显示一级，并提供返回按钮。

- Switching chart categories keeps the insert dialog and preview in place. The Vue and React preset galleries can now reserve empty columns to keep card sizes stable. Object properties fit the slide editor sidebar, and wide chart data scrolls within the table.

  切换图表类型时，插入弹窗和预览保持原位。Vue 和 React 的预设图库可保留空列，避免卡片随数量变化而缩放。演示文稿的对象属性适应侧栏宽度，图表数据过宽时仅在表格内横向滚动。

- Chat Message List now shows a circular down arrow at the bottom center when newer content is below the viewport. The button keeps its localized name and returns keyboard focus to the conversation after jumping.

  聊天消息列表下方还有内容时，底部中央会显示圆形向下箭头按钮。按钮保留本地化的“回到最新”提示，点击后恢复自动跟随，键盘焦点回到消息列表。

- Sent chat messages now show images and files above the text. The new `wrap` layout in Vue and React shows a single image at its original aspect ratio and wraps multiple attachments in selection order. Draft attachments stay in a single row.

  聊天消息发出后，图片和文件显示在正文上方。Vue 和 React 附件组件新增 `wrap` 布局，单图按原比例完整展示，多个附件按选择顺序自动换行。草稿附件仍保留在一行。

- Checkbox now scales its square and centered marks across all five sizes, keeping the default at 16px. TreeView and TreeSelect use the same 14px small mark. Checking, clearing and partially selecting transition smoothly and respect reduced motion.

  Checkbox 的方框、对号和半选横线随五档尺寸同步缩放，默认边长仍为 16px。TreeView 和 TreeSelect 复用 14px 小号方框，标记保持居中。选中、取消和半选之间平滑过渡，开启减少动态效果时立即切换。

- Vue and React form controls now use a thin outline on the page surface. Placeholders are easier to distinguish from disabled text. AI provider settings keep the default segmented control on a plain background, show the selected model beside the advanced settings title and stack fields when space is limited.

  Vue 和 React 的表单控件采用页面底色和细边框，占位提示与禁用文字更容易区分。AI 服务商设置去掉了多余的灰底，保留分段控件的默认外观。已选模型名与“自定义设置”同排显示，窄屏下高级字段自动换行。

- TypeScript projects can use the React clipboard action and text controls without referencing internal UI declarations. The shared UI entry point now exports `ClipboardWriteRequest`.

  TypeScript 项目使用 React 剪贴板操作和文本控件时，无需引用组件库的内部声明。现在可从 `@quirekit/ui/shared` 导入 `ClipboardWriteRequest`。

- Vue and React command palette dialogs now use the full content width and let the results scroll between the search field and footer. Vue triggers also open the dialog when the host omits the `open` prop. Update the shared styles with the components.

  Vue 和 React 的命令面板弹窗现在用满内容区宽度，搜索结果在输入框与页脚之间滚动。Vue 未传入 `open` 时也可通过触发器打开弹窗。升级组件时请同步更新共享样式。

- Vue and React buttons now support rich content such as thumbnails and multi-line summaries with native keyboard activation and visible focus. Editor controls use shared sizing, theme and label styles. Narrow screens keep document settings and chat actions within reach, and dialogs inherit the active editor’s appearance.

  Vue 和 React 按钮现在可以直接承载缩略图和多行摘要，保留键盘操作和可见焦点。编辑器控件统一使用共享的尺寸、主题和标签样式。窄屏下文档设置和对话操作更容易触达，弹窗跟随当前编辑器的外观。

- Align mobile field and joined button heights while keeping room for touch. Compact tags, badges and avatars, align notification markers with visible corners and soften neutral outlines and dividers in Vue and React.

  Vue 和 React 同步收紧移动端表单与拼接按钮的可见高度，保留点按空间。缩小标签、徽标和头像，角标贴合可见边角，减淡默认外框与分隔线。

- Vue and React now keep a single Cancel action in the header of bottom action lists, give desktop pickers room to compare options, and keep long dialog actions together. Shared styles simplify panel edges, enlarge common touch targets and improve number entry, date selection and table size previews. Color palettes and channel fields wrap to fit narrow containers. Refresh the generated styles when upgrading.

  Vue 和 React 的底部操作列表在标题栏保留一个取消入口，桌面选择器为并排比较留出空间，长文案弹窗的两个操作保持同排。共享样式精简面板边线，扩大常用触控区域，改善数字输入、日期选择和插表范围预览。色板与通道输入会随容器宽度换行。升级时请同步更新生成的样式。

- Cursors now match what each part does. Text fields, comboboxes, tag fields and typed date and time fields show the text cursor over their whole frame, and pressing the padding or a leading mark places the caret. Unavailable menu items, commands, sources and steps show the not-allowed cursor, and color sliders and floating panel headers show a grabbing hand while dragged. A disabled calendar now greys out its days and no longer reacts to hover.

  光标与每个部位的用途一致：文本框、组合框、标签输入和可键入的日期时间框在整个外框内显示文字光标，按下留白或前置图标也会定位到输入处；不可用的菜单项、命令、来源和步骤显示禁止光标；颜色滑块和浮动面板标题栏拖动时显示抓手。整体禁用的日历会把日期置灰，悬停不再有反应。

- Date-time range fields now show each endpoint as soon as its date and time are complete. The panel keeps the first selection visible while you pick the other endpoint. Confirm submits both values together. Cancelling restores the original range. Empty ranges start at the first endpoint when reopened.

  日期时间范围选完一侧后，输入框立即显示该侧的日期时间。切换到另一端时，面板摘要保留已选的一端。点击「确定」后一起提交起止时间，取消后恢复原值。空范围重新打开时从开始时间选起。

- The Vue dialog no longer leaves the page unclickable after several dialogs replace one another.

  Vue 对话框连续切换后，页面不再出现无法点击的情况。

- Vue and React now share tighter vertical spacing for touch panels, cards, table cells and lists. Bottom drawer forms keep mouse controls compact and preserve 44px touch targets. Panel actions and inputs remain distinct in dark mode. Embedded calendars fit all seven columns in narrow containers.

  Vue 和 React 统一收紧触屏面板、卡片、表格和列表的纵向留白。底部抽屉的表单控件在鼠标操作时沿用所选尺寸，触屏操作保留 44px 命中区。深色面板里的输入框和按钮更容易辨认，内嵌日历在窄容器内完整显示七列。

- Use 36px buttons in the mobile EditBar and its command panels. Standalone actions keep a 44px touch target, and the panels wrap without horizontal scroll arrows.

  移动编辑栏和命令面板的按钮默认高 36px，独立按钮保留 44px 点击区。面板按行换行，避免出现横向滚动箭头。

- Editable now looks like plain text by default: hovering adds no background, the text can be selected and copied, and only the pencil icon next to it starts editing. Set `variant="block"` for the previous block that highlights on hover and edits from any point. An explicit `activationMode` still takes precedence.

  行内编辑默认显示为普通文字：悬停没有背景，文字可以选中复制，只有右侧的铅笔图标进入编辑。需要原来悬停有浅底、点任意位置编辑的整块形式，设置 `variant="block"`。显式传入的 `activationMode` 仍然优先。

- Find import and export under File across editors. Format icons, extensions and scope notes make it easier to choose the right output. Narrow workspaces can navigate one menu at a time. Block asks before replacing content, Sheets also exposes data import and print settings under File, and slide tabs no longer cover file actions. Markdown keeps the search when returning to the mobile Insert menu. Common editing and embedded workspace controls use consistent icons.

  各编辑器统一从“文件”进入导入和导出。格式图标、扩展名和范围说明帮助区分输出内容，窄屏可逐层选择和返回。Block 在替换正文前确认，表格可从文件菜单导入数据和打开打印设置，演示文稿的任务页签不再遮挡文件入口。Markdown 手机端返回“插入”菜单时保留搜索词。常用编辑操作与嵌入工作区同步对齐图标。

- Floating selection toolbars now have a thin theme border, keeping them visible against light pages. Shared controls handle paging, copy feedback, keyboard navigation, color swatches and empty states across editors. Flowchart properties stay open for consecutive edits, and diagram galleries support keyboard selection and preview.

  选区浮动工具栏增加随主题变化的细边框，在浅色纸面上也能看清边界。各编辑器统一使用公共分页、复制反馈、键盘导航、色板和空状态控件。流程图属性面板支持连续修改，流程图与思维导图模板库支持键盘选择和预览。

- Editor toolbars, context menus and embedded workspaces now use consistent names and icons for common actions. Touch menus keep file details and explain unavailable actions. Markdown supports arrow-key navigation through the style selector, Classic keeps the return action available in narrow review previews, and cutting selected OFD text removes the selection and supports undo.

  编辑器的工具栏、右键菜单和嵌入工作区统一了常用操作的名称与图标。触控菜单保留文件信息并说明不可用原因。Markdown 可用方向键在文字样式与相邻按钮间移动，Classic 窄屏只读预览可直接返回审阅，OFD 剪切正文选区后会移除原文并支持撤销。

- Spreadsheet and presentation color controls now follow the interface language for labels, options and reset actions. In Vue and React, mobile color pickers reopen on the preset palette even when the previous drawer is still closing.

  表格与演示稿的颜色控件会按界面语言显示标题、选项和重置操作。Vue 和 React 的手机选色面板在关闭动画结束前也能立即重开，并回到快捷色板。

- Editor panels now share bookmark lists, link actions, expandable sections and form controls. Spreadsheet formatting uses the common color picker, and OFD measurements support decimal entry. Vue and React tree items expose a single accessible name for each node.

  编辑器面板统一复用书签列表、链接操作、折叠区和表单控件。表格条件格式使用通用取色器，OFD 尺寸字段支持小数输入。Vue 和 React 的树节点都只向读屏软件提供一次节点名称。

- English workspace copy can choose a singular or plural noun for a count with `{0:page|pages}`, so messages read "1 page" and "3 pages". Editable fields now lowercase the label after the English verb, as in "Edit file name", and keep initialisms such as "PDF".

  工作区英文文案可用 `{0:page|pages}` 按数量选用单复数名词，界面显示“1 page”“3 pages”。可编辑字段的英文提示在动词后把标签首字母改为小写，如“Edit file name”，PDF 这类缩写保持不变。

- Vue and React ActionSheet now span the viewport on desktop and mobile and use the theme text color for actions. Standalone menu and picker triggers and command retries have visible outlines. Custom table insertion uses a primary submit button. Standard Drawer sizes and the Button default stay unchanged.

  Vue 和 React 的 ActionSheet 在桌面与移动端都铺满视口宽度，操作文字跟随主题。独立菜单、选择器的默认入口及命令重试按钮增加描边，自定义表格插入使用主色提交按钮。普通 Drawer 尺寸和 Button 默认外观保持不变。

- Editable places a compact edit icon next to the displayed text and makes room for Save and Cancel only during editing. Vue now preserves the draft when focus moves to a custom action, matching React.

  行内编辑的图标紧跟文字，进入编辑后才为保存和取消按钮留出空间。Vue 在焦点移至自定义操作时保留草稿，与 React 一致。

- Vue and React now support icon-sized actions with `QuireIconButton inline` and `QuireClipboard mode="inline"`. Text clipboards default to an adjacent copy icon. Keycaps align with surrounding text, short textareas respect their row count, and switches use an inset thumb on a filled track.

  Vue 和 React 新增 `QuireIconButton inline` 和 `QuireClipboard mode="inline"`，行内操作只占图标本身的尺寸。文本复制默认使用紧邻内容的图标。键帽与相邻文字垂直对齐，短文本框按指定行数留出空间，开关改用实底轨道和内缩滑块。

- Vue and React comment drafts distinguish pending, failed and empty mention searches and prevent stale selections. Chat composers now hint at the current Enter action. Long titles and actions wrap in narrow dialogs and sheets, mixed action groups align their labels, and React buttons preserve the trigger attributes needed to return focus.

  Vue 和 React 评论草稿区分成员查询中的等待、失败和无匹配状态，防止误选旧结果。聊天输入框根据当前操作提示软键盘。窄屏弹窗与操作面板支持长标题和按钮换行，同组操作的文字对齐。React 按钮保留触发器标记，关闭弹窗后焦点能回到原处。

- Vue and React menus track the pointer across rows and preserve diagonal travel into submenus. Popups fade in when motion is enabled and use themed scrollbars outside the application root. Outlined toolbars have a clearer edge. Panel close actions, field arrows and shortcut labels align consistently. Color controls share a compact layout, and custom table dimensions open underneath a grid with uniform selection borders.

  Vue 和 React 菜单高亮跟随指针切换，斜向进入子菜单时保留当前分支。弹层在允许动效时淡入，挂载到应用外也沿用主题滚动条。描边工具栏边界更清晰，面板关闭图标和下拉箭头对齐内容边缘，组合快捷键分隔显示。选色控件排列更紧凑，表格网格选框等粗，自定义行列在网格下方展开。

- On phones, AI conversations fill the visible screen and keep the composer above the keyboard. Return to the document to check a reference, then reopen the conversation with your draft and reading position intact. Responsive panels can stay open across orientation changes, and hidden Vue and React message lists preserve their reading position.

  手机上的 AI 对话占满可见屏幕，输入框跟随软键盘上沿。返回文档核对引用后，再打开对话可以接着阅读和编辑草稿。支持响应式布局的面板可以在旋转屏幕时保持打开，Vue 和 React 的消息列表在隐藏后都能保留阅读位置。

- On phones, mind maps, flowcharts, whiteboards, data views and text diagrams open in full-screen workspaces with persistent save controls. The spreadsheet function library and column options open from the bottom and let you return without losing the current search or selection. Narrow editors keep more room for the document, slide or drawing. This update also improves color-picker focus, custom table sizes, keyboard navigation for custom slide shows and English drawing controls.

  手机上的思维导图、流程图、白板、多维表格和文本绘图改为全屏编辑，保存或应用按钮保持可见。表格函数库和列选项从底部打开，返回时保留搜索内容或原选区。窄屏下为正文、幻灯片和画布留出更多空间，同时改进选色后回焦、自定义插表、放映列表键盘操作和英文绘图控件。

- Use the full QuireKit control library in React 19 through `@quirekit/ui-react`, including forms, menus, configured toolbars, media, prose and chat controls. Import `@quirekit/ui-react/styles.css` once. The React package runs without Vue. Both adapters share styles and interaction rules, and React examples now include live TSX and generated API documentation.

  新增 React 19 原生组件库 `@quirekit/ui-react`，覆盖表单、菜单、配置式工具栏、媒体、排版和聊天等全部公共组件。应用引入一次 `@quirekit/ui-react/styles.css` 即可使用，无需安装 Vue。两端共用样式和交互规则，React 文档提供可运行的 TSX 示例和自动生成的 API。

- In Vue and React menus, pressing Escape twice in quick succession closes the submenu first, then the parent menu and returns focus to the trigger.

  在 Vue 和 React 的多级菜单中快速连按两次 Esc，第一次关闭子菜单，第二次关闭父菜单并将焦点还给触发按钮。

- FileIcon now shows the OFD badge for files with an OFD media type even when the filename has no recognizable extension.

  文件名缺少可识别的扩展名时，FileIcon 现在也能根据文件的媒体类型显示 OFD 图标。

- Open color pickers in a single bottom drawer on phones. The precision editor keeps a labeled path back to the palette. Panels with a title use a left chevron with an accessible name, and dialogs can place navigation before the title.

  手机选色从底部打开，快捷色板与精确选色共用一个面板。精确选色保留“返回快捷颜色”文字。有标题的面板用左折角图标返回并保留辅助名称，弹窗支持在标题前放置导航按钮。

- The Paper size panel keeps its custom size fields in view when the window is short: only the list of papers scrolls. Each paper preview now shows its true proportions. `EditorUIPaperPanel` items carry `width` and `height` instead of a `previewClass`.

  窗口较矮时，“纸张大小”面板下方的自定义尺寸始终可见，只有纸张列表自己滚动。每种纸张的小图按真实比例显示。`EditorUIPaperPanel` 的选项改为提供 `width` 和 `height`，不再需要 `previewClass`。

- Share overlay spacing tokens across Vue and React. Keep search fields and results aligned in hierarchical pickers, remove nested list padding in selection panels, and align calendar and clock rows with more room below the actions.

  Vue 和 React 共用浮层间距 Token。层级选择器的搜索框与结果列表保持对齐，带标题的选择面板消除重复留白。日期与时间逐行对齐，底部操作栏留出更多空间。

- Date and time pickers, including their range forms, now open from a press anywhere in the field and no longer accept typing by default. Pressing the start or end value edits that side first, the clear button only clears, and focus returns to the field after closing. Set `editable` to allow typed values; `DateInput` and `TimeInput` are unchanged. In the OFD editor, choosing a date with the keyboard inside a content control dialog now works on the first opening.

  日期、时间选择器及其范围形式现在点击框内任意位置即可打开面板，默认不再接受键入。点击开始或结束的值会先编辑对应一侧，清除按钮只负责清除，关闭后焦点回到输入框。需要键入时设置 `editable`；`DateInput` 和 `TimeInput` 保持不变。OFD 编辑器的内容控件对话框首次打开日历时，也可以直接用键盘选择日期。

- Add a `presentation` icon for slide decks and presentation editors.

  新增 `presentation` 演示文稿图标，用于演示文稿与幻灯片编辑器入口。

- Vue and React now default shared controls to 28px (`md`). The five heights are 24, 26, 28, 32 and 36px. To preserve the previous heights of explicit `sm`, `md` and `lg` controls, use `md`, `lg` and `xl` respectively. The old 40px `xl` has no direct equivalent. Text actions use regular type without horizontal padding or an underline. Link actions keep a thin underline, and secondary actions have a soft fill. Preview tabs share one frame and embedded source opens immediately. Document code fences still start collapsed. Inline checkboxes preserve paragraph markup, touch time pickers keep the confirmation target reachable, and Vue popovers accept a maximum height.

  Vue 和 React 的通用控件默认采用 28px 的 `md`。五档高度依次为 24、26、28、32、36px。显式使用旧 `sm`、`md`、`lg` 的页面若需保持原高度，请分别改用 `md`、`lg`、`xl`。旧版 40px 的 `xl` 没有直接对应档位。文字命令使用常规字重，去掉横向内距和下划线。行内动作保留细下划线，次操作使用柔和底色。预览和源码共用外框，嵌入式源码默认展开，正文代码块仍默认收起。段内复选框保留段落结构，触屏时间选择器扩大确认热区，Vue 浮层支持指定最大高度。

- Add a divided Accordion variant and a responsive `qk-statistic-group` layout for Vue and React. Attachment lists now separate adjacent files with a single rule. Plain Descriptions align labels across columns when values include actions.

  Vue 和 React 的折叠面板新增仅显示分隔线的 `divided` 外观，统计组可通过 `qk-statistic-group` 随容器宽度切换布局。附件列表只在相邻文件间显示分隔线。无分隔线的横向详情中，行内操作不再导致各列标签错位。

- Clear, reveal and open marks inside text, search, combobox, tree, cascader, tag, password, date and time fields now share one look: an icon with no background or border in any state, which only darkens on hover. Fields keep room for the mark, so text no longer shifts when it appears, and long text is shortened before it.

  文本、搜索、组合框、树选择、级联、标签、密码和日期时间框里的清除、显示密码和打开图标统一为纯图标：任何状态都没有底色和边线，悬停只加深图标颜色。输入框始终为图标留位，图标出现或消失时文字不再移动，长文字在它之前截断。

- Rating stars now default to golden yellow. Set the `color` prop to a CSS color or variable to customize filled stars and hover previews in Vue and React. Disabled ratings stay neutral.

  Vue 和 React 的 Rating 评分星标默认改为金黄色。可通过 `color` 传入 CSS 颜色或变量，自定义已选星标与悬停预览的颜色。禁用状态保留灰色。

- React popovers can keep their aligned edge when they flip, and preset galleries support dragging enabled cards with actions. React also exposes `useClipboardAction` for custom copy controls. Pressing Escape in a submenu now returns focus to its parent. Both adapters share the same placement helper.

  React 浮层翻转时可以保留原来的对齐端，预设图库支持拖动带操作且未禁用的卡片。React 还提供了 `useClipboardAction`，方便自定义复制控件。在子菜单按 Esc 会将焦点交还父菜单。React 和 Vue 共用同一套浮层方位计算。

- Drawers settle directly from a drag. Chat lists pause following before showing the jump control and use closer spacing on small screens. Standalone icon actions gain larger touch targets. Switch thumbs stay on track in RTL and are easier to see when off. Attached counts grow inward and short empty-state titles wrap more evenly.

  On narrow screens and touch devices, buttons use five visual sizes within reserved tap targets. Long button labels can wrap between icons. Inline copy icons stay compact. Buttons use their own press feedback without an extra browser highlight. Action sheet titles clear the drag handle.

  抽屉拖动后从松手位置停靠。消息列表先暂停跟随，再按阅读距离显示回到底部的按钮，窄屏消息间距更紧凑。独立图标按钮扩大触屏点击范围。开关滑块在从右向左布局中保持在轨道内，关闭时轮廓更清楚。角标向内增加位数，空状态短标题换行更均衡。

  窄屏和触屏按钮在预留的点击区域内按五档尺寸显示，长文案可在图标之间换行，行内复制图标保持紧凑。按钮保留自身按压反馈，去掉浏览器叠加的高亮。操作面板标题避开拖动手柄。

- Bottom drawers and action sheets now span the available width and align their content in a centered column. Narrow steps, tag fields and date-time controls reflow, common panels use tighter vertical spacing, and tree disclosures expose their name and state. Touch layouts give selection, split actions, media controls and navigation more room without enlarging the icons.

  底部抽屉和操作面板铺满可用宽度，内容在同一列居中对齐。步骤条、标签输入与日期时间控件在窄容器内重新排布，常用面板收紧纵向间距，树节点展开按钮提供可访问名称和状态。触屏下扩大候选、分裂按钮、媒体和导航的操作区域，保留图标尺寸。

- Comments and revisions stay readable on crowded pages. Cards are arranged per page and no longer make the document longer: when a page has no room, unselected items become one-line rows and the rest are counted as "N more on this page". The selected card lines up with its text, long threads scroll inside the card, and consecutive paragraphs deleted by one author share a card. Clicking text never scrolls the document, clicking a card scrolls only when its text is off screen, unsent replies stay open, and text that carries both a comment and a revision can be clicked again. Cards and lines also follow zoom changes.

  批注和修订很多时，页边栏仍然清楚好读。卡片按页排列，不再把文档撑长：一页放不下时，没选中的缩成一行，其余合计为“本页还有 N 条”。选中的卡片与正文对齐，很长的批注在卡片内滚动，同一作者连续删除的几段合成一张卡片。点正文时文档不滚动，点卡片只在正文不可见时才滚动，没发出的回复会一直保留，同时带批注和修订的文字也能点中。缩放后卡片和连线的位置保持正确。

- Review marks beside wide paper now sit in a strip of their own, so the whole page can be scrolled into view and the caret never hides under them. Clicking marked text keeps its card fully visible near the edges of the window, and a change that spans pages shows its card beside the line you clicked. After you accept or reject a change opened from a mark, the next one is selected. Collapsed rows, formatting changes and the "more on this page" entry read more clearly, and the selected side of a segmented control stands out on light backgrounds. The outline no longer appears twice after loading with a dark theme.

  纸张较宽时，审阅标记单独占一条窄栏，整页都能滚动到可见位置，光标不会被标记挡住。在窗口边缘点击带批注或修订的文字时，卡片保持完整可见；跨页的修订会把卡片显示在所点的那一行旁边。从标记里接受或拒绝一条修订后，自动选中下一条。收起的单行、格式修订和“本页还有 N 条”更易读，分段控件在浅色背景上也能看清选中的一侧。深色主题下打开编辑器时，大纲不再重复显示。

- Text that one author deletes and replaces in the same place now shows as one "Replaced: old → new" card, and accepting or rejecting it handles both halves in one undo step; "Handle separately" splits it again. On pages with many revisions, a line to the text is drawn only for the selected revision and the one under the pointer. Selecting a card in the rail keeps it where it is, and one selected in the text stays inside the window. Revision decisions also accept an explicit set of changes.

  同一作者在同一处删掉旧文字、写上新文字时，现在合成一张“替换：旧 → 新”的卡片，接受或拒绝会同时处理两处，一次撤销即可恢复；需要时可以“分开处理”。修订很多的页面只给选中的和鼠标指着的修订画连线。在页边栏里选中的卡片留在原处，从正文选中的卡片不会落到窗口外。修订决定也支持一次指定多条修订。

- Vue and React theme providers now inherit local token and component overrides across nested scopes and portaled panels. Editors use scoped themes and dedicated control properties for touch menus, Markdown spacing and compact layouts.

  Vue 和 React 的主题提供器支持在嵌套区域和浮层中继承局部主题变量与组件配置。编辑器通过局部主题和组件属性统一设置触屏菜单、Markdown 间距和紧凑布局。

- The signature and seal panel is built from library components. Saved signatures and seals appear as gallery cards that can be dragged onto the page; edit, certificate binding and delete sit in each card's menu, and the binding state is written under the name. Pending placements use a list box, with actions for the selected placement below it. `EditorSealLibrary` replaces its `status` slot with the `describe` and `itemActions` props and an `action` event, and `QuirePresetGallery` adds `itemDraggable` with an `itemDragstart` event.

  签名与印章面板改由组件库构成：已保存的签名和印章以图库卡片展示，可直接拖到页面；编辑、绑定证书和删除收在卡片菜单中，绑定状态写在名称下方。待签章位改用列表框，所选章位的操作显示在列表下方。`EditorSealLibrary` 以 `describe`、`itemActions` 属性和 `action` 事件取代 `status` 插槽；`QuirePresetGallery` 新增 `itemDraggable` 与 `itemDragstart` 事件。

- Segmented no longer offers `shape="square"`. Use the default `rounded`, or `pill` for a fully rounded track and selection. Interfaces that need sharp corners can set the radius theme tokens to zero.

  Segmented 去掉了 `shape="square"`。请改用默认的 `rounded`，或用 `pill` 让轨道与选中块两端呈半圆；确实需要直角的界面可以把主题的圆角令牌设为零。

- Cascader now leaves 6px between the trigger and popup and between adjacent panels when space permits. Nested panels prefer the same side near screen edges. React restores the selected path on reopening. Cascader and TreeSelect align search fields and options with equal spacing around the divider.

  级联选择器在空间足够时为触发框和面板、相邻面板之间留出 6px 间距，靠近屏幕边缘时优先向同一侧展开。React 版重新打开时能正确显示已选路径。级联选择器和树选择器的搜索框与选项左右对齐，分割线上下留白相等。

- Worksheet tab colors and cell fills now share a mobile color sheet with a single navigation row, aligned fields and room for the on-screen keyboard. Custom tab colors still require confirmation. Vue and React expose QuireColorPickerSheet for custom workflows, and React now includes useQuireNarrowLayout.

  工作表标签和单元格填充共用手机选色面板。返回和关闭排在同一行，格式与颜色值等高，键盘弹出后保持输入框可见。自定义标签颜色仍需确认。Vue 和 React 都提供 QuireColorPickerSheet，React 补齐了 useQuireNarrowLayout。

- Editor UI now exposes framework-independent workspace and formatting helpers alongside shared Vue controls. Editors show the accepted document name after renaming. Classic keeps focus when you click a toolbar field again immediately after a command, and the presentation editor shows numeric font sizes in English. Inline color menus let you return to the palette and switch formats without losing the selected text in OFD.

  Editor UI 提供独立于框架的工作区与格式工具以及共享 Vue 控件。重命名后，标题显示编辑器实际接受的名称。Classic 执行命令后立即再次点击工具栏输入框时，焦点会留在该输入框。演示文稿编辑器的英文界面使用数字字号。内嵌颜色菜单支持返回快捷色板，OFD 中切换颜色格式时会保留文字选区。

- Shared control layouts, color menus and editor notices now use the same styles in the UnoCSS preset and the precompiled QuireKit stylesheet. Update the preset or precompiled CSS alongside the editor packages and keep importing each editor’s existing stylesheet.

  控件布局、颜色菜单和编辑器提示现在通过 UnoCSS 预设与预编译样式表提供同一份样式。升级编辑器包时请同步更新预设或预编译 CSS，并继续引入各编辑器原有的样式表。

- Short, full-height chat lists reserve room beside messages for the jump-to-latest button, keeping links and citations clickable. Docked assistants preserve reading space on short screens and can start the prompt at one row.

  高度受限的聊天列表会在消息旁为“回到最新”按钮留出空间，避免挡住链接和引用。侧栏助手在小屏幕上保留消息阅读空间，提问框可以从一行开始随内容增高。

- Remove the extra outline from floating toolbars and give segmented controls a softly raised selection that stays distinct from hover in dark themes across Vue and React.

  Vue 和 React 的悬浮工具栏去掉多余的外圈描边，分段控件的选中块增加轻微投影，深色主题下选中与悬停状态更易区分。

- Press Escape while dragging a splitter to restore the panel sizes from the start of the drag. Calendars and date pickers show a clearer dot for today. Short elapsed times in chat leave room for three digits so the disclosure arrow stays in place. Telephone fields preserve international number order inside right-to-left forms unless their direction is set explicitly. React menus now open on the first tap in WebKit. Vue dialogs now hydrate in place before moving into the document body.

  拖动分栏时按 Esc 可恢复本次拖动前的面板比例。日历和日期选择器用更清晰的圆点标记今天。聊天过程为短耗时预留三位数字的空间，减少展开箭头的移动。从右向左排版的表单中，电话输入框默认保持国际号码的正常顺序，也可显式指定方向。React 菜单在 WebKit 中轻触一次即可打开。Vue 对话框在原位置完成服务端渲染内容的接管，再移入文档主体，避免首次加载时节点不匹配。

- Splitters with `handleVariant="hover-bar"` now leave an 8px gap between panes while keeping the full drag target. The framed layout keeps the gap visible when the handle is hidden or locked. Borderless workspaces retain their own surfaces.

  Splitter 使用 `handleVariant="hover-bar"` 时，面板间距改为 8px，拖动范围保持不变。带外框时，短柄隐藏或布局锁定后仍能看清间隔。无外框工作区继续沿用应用提供的底色。

- Changing numbers no longer move what sits beside them. Slider and progress values, compact pagination and ranges, carousel and comment positions, reply branches, media time and zoom percentages reserve the width of their longest text and use digits of equal width.

  数字变化时不再推动旁边的内容。滑块与进度的数值、紧凑分页与条目范围、轮播和评论的位置、回复分支、播放时间及缩放百分比按最宽的文字预留宽度，并使用等宽数字。

- Keep mobile color swatches, clipboard and upload controls, pagination and inline actions compact while preserving their touch targets. Keep custom palettes usable on short screens and align keyboard focus, menu dismissal and accessible feedback across Vue and React.

  缩小移动端选色、复制、上传、分页及行内操作的可见尺寸，保留触控范围。修复短屏自定义色板布局，统一 Vue 和 React 的键盘焦点、菜单关闭和无障碍反馈。

- The editor toolbar gives localized font names more room and shows the full name on hover. Vue and React comboboxes show an ellipsis for long values when unfocused and keep the text scrollable during editing.

  编辑器工具栏为本地化字体名预留了更多空间，悬停时显示全名。Vue 和 React 的组合框在失焦时用省略号标示过长的值，编辑时仍可滚动查看完整内容。

- Adds a file comparison icon, `fileDiff`.

  新增文件对比图标 `fileDiff`。

- Adds a `stamp` icon to the editor icon set.

  编辑器图标集新增 `stamp` 图标。

## 0.3.3

### Patch Changes

- Mind map topics can carry an XMind flag and free-text labels, drawn on the map and kept through XMind import and export, the clipboard and Agent edits. The toolbar gains Markers, Labels and Content buttons that open the topic content panel directly; the UI library adds a tag icon, and its Select no longer lengthens a scrolling container.

  思维导图主题可以设置 XMind 旗帜和文本标签，画在导图上，并在 XMind 导入导出、剪贴板与 Agent 编辑中保留。工具栏新增“标记”“标签”“内容”按钮，直接打开主题内容面板；组件库新增标签图标，下拉选择不再撑长外层滚动区域。

- Hosts can offer topic types with display names and suggested labels to the mind map editor. The type field becomes a searchable list that also accepts new types, topics show a type's display name, and type, reference and properties move into a folded Advanced section. Combobox options now show their descriptions.

  接入方可以为思维导图编辑器配置带显示名的主题类型和常用标签。类型改为可搜索、也可输入新值的下拉框，节点上显示类型的显示名；类型、引用与属性收进默认折叠的“高级”区域。下拉搜索框的选项现在会显示说明文字。

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

## 0.3.2

### Patch Changes

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

## 0.3.1

## 0.3.0

### Patch Changes

- Show General alignment with a shared cell icon. Reflect the selection's horizontal and vertical alignment independently in the workbook ribbon, including ranges with mixed alignment.

  为常规对齐补充公共单元格图标。表格功能区分别显示选区的水平和垂直对齐状态，并识别各方向的混合设置。

## 0.2.1

## 0.2.0

### Patch Changes

- AI settings are rebuilt around providers. A settings dialog lists each provider on one line with its mark and status; a provider is added by picking it from a list with logos, signing in where the provider allows it or pasting a key, and its address, protocol and models sit under collapsed custom settings. A QuireKit AI Host is added the same way. Each provider saves on its own and the application reconnects once when the dialog closes. Provider plugins can carry a `logo`, and `QuireSelect` gains a `leading` slot for an icon before the value. The model menu becomes two levels: it shows the model and thinking level, and opens a searchable model list or the levels in place.

  AI 设置改为按服务商组织：设置弹窗里每个服务商一行，显示标志和状态；添加时从带标志的列表选择服务商，可登录的直接登录，否则填写密钥，接口地址、类型和模型收在“自定义设置”里；QuireKit AI Host 也用同样方式添加。每个服务商单独保存，关闭弹窗时才重新连接一次。服务商插件可以带 `logo`，`QuireSelect` 新增 `leading` 插槽，用来在值前显示图标。模型菜单改为两级：第一级显示模型和思考强度，点开后在原位置显示可搜索的模型列表或思考档位。

- Dialogs now keep a fixed size by default, so switching tabs, revealing sections or loading results no longer makes them grow; extra content scrolls inside the body. `size` offers four fixed presets (`mini` 360 × 240, `small` 480 × 360, `medium` 640 × 480 as the default, `large` 880 × 640) plus `auto`. `width` and `height` override one dimension, and `height="auto"` keeps a preset's width while the height follows the content, which suits confirmations and short forms. The editors' dialogs were reviewed and given the size that fits their content.

  对话框默认固定大小：切换选项卡、展开区块或加载结果时不再变高，多出的内容在正文内滚动。`size` 提供四档固定尺寸（`mini` 360 × 240、`small` 480 × 360、默认 `medium` 640 × 480、`large` 880 × 640）和 `auto`；`width`、`height` 可单独覆盖一维，`height="auto"` 保留预设宽度、高度随内容，适合确认和短表单。各编辑器的对话框已逐个调整到合适的尺寸。

- Dialogs gain a `max` size that fills the viewport and leaves a 32px margin on every side. Mind maps, whiteboards, flowcharts, data views and text diagrams opened from a document now use it, so their editors take the whole dialog.

  对话框新增 `max` 尺寸：占满视口，四周各留 32px。从文档中打开的思维导图、白板、流程图、多维表格和文本图表改用它，编辑区占满整个弹窗。

- The icon catalog adds `animation` (an object with a motion trail), `animationEntrance`, `animationEmphasis` and `animationExit` (an arrow into a box, a box with rays, an arrow out of a box), `slideTransition` (one slide in front of another), `freehand` (a drawn curve) and `editPoints` (an outline with its vertices) for presentation editors.

  图标库新增 `animation`（带运动尾迹的对象）、`animationEntrance`、`animationEmphasis`、`animationExit`（箭头进框、方块加光芒、箭头出框）、`slideTransition`（前后叠放的两张幻灯片）、`freehand`（手绘曲线）与 `editPoints`（标出顶点的轮廓），供演示文稿编辑器使用。

- The icon catalog adds `chartScatter`, `chartRadar` (a data polygon inside a pentagon grid) and `qrCode`, so chart menus can mark every chart kind and editors can offer QR codes.

  图标库新增 `chartScatter`（散点图）、`chartRadar`（五边形网格中的数据多边形）与 `qrCode`（二维码），图表菜单可为每种图表配图标，编辑器可提供二维码入口。

- Adds the `designTheme` icon for theme galleries.

  新增用于主题库的 `designTheme` 图标。

- Adds object tool icons for shape, picture and text styling, table cell margins and chart tools.

  新增对象工具图标：形状、图片与文字的样式和效果，单元格边距与图表工具。

- Adds presentation icons: color scheme, background style, slide size, slide sorter, notes page, gridlines, guides, presenter view, laser pointer, pen, highlighter, eraser and export.

  新增演示类图标：配色方案、背景样式、幻灯片大小、幻灯片浏览、备注页、网格线、参考线、演讲者视图、激光笔、画笔、荧光笔、橡皮擦与导出。

- Adds the `textAutoFit` icon for text box autofit menus.

  新增用于文本框自动调整菜单的 `textAutoFit` 图标。

- Adds the `textBoxVertical` and `textDirectionVertical` icons for vertical text boxes and text direction menus.

  新增 `textBoxVertical` 与 `textDirectionVertical` 图标，用于竖向文本框和文字方向菜单。

- Sections can show line numbers and place their text vertically on the page as in Word: line numbers restart on each page or section or run through the document, show every Nth line from any start and can be left out for single paragraphs; text can be centered, bottom-aligned or justified between the margins. Both paint in Canvas and SVG, are set from the Page tab, the paragraph settings or the AI, and round-trip through DOCX.

  分节可以像 Word 一样显示行号并设置页面垂直对齐：行号可每页、每节重新编号或全文连续，可从任意数字开始、每隔几行显示，并可让单个段落不参与编号；正文可在上下页边距之间居中、底端对齐或两端对齐。两者在 Canvas 与 SVG 中显示，可从“页面”功能区、段落设置或 AI 设置，并经 DOCX 往返。

- The mind map toolbar lays out its frequent actions as labelled buttons in the order people work — topic, subtopic (with parent and floating topics in its menu), relationship, summary, boundary, image, link, note, priority, style and structure — while the file menu, undo and redo stay icon-only like the other editors. A Pan / Select switch (H / V) chooses what dragging empty canvas does, "New from template…" and "Import…" are separate file menu items with import opening the file picker directly, editing commands live in the context menu, and narrow toolbars drop the text. New icons cover the mind map actions and marquee selection.

  思维导图工具栏把常用操作按使用顺序平铺成带文字的按钮：主题、子主题（父主题和自由主题在它的下拉里）、关联线、概要、外框、图片、链接、备注、优先级、样式、结构；文件菜单和撤销、重做与其他编辑器一致，只用图标。新增“拖动画布 / 框选”开关（快捷键 H / V），决定在空白处拖动时做什么；“从模板新建…”和“导入…”拆成文件菜单里的两项，导入直接打开选择文件的窗口；编辑类操作放在右键菜单；工具栏变窄时自动只显示图标。新增一组思维导图操作和框选图标。

- The expand and collapse branch icons use a boxed plus and minus, readable at toolbar size.

  展开、折叠分支图标改为方框加号与方框减号，在工具栏尺寸下清晰可辨。

- Mind map relationships can be drawn by selecting one topic, choosing Relationship and clicking the other topic. A panned canvas no longer jumps back when the drag is interrupted, the outline stays beside the canvas and collapses to a floating button, the toolbar has a single Select mode switch, and branch folding uses its own expand and collapse icons.

  思维导图选中一个主题后点“关联线”，再点击另一个主题即可连线；拖动画布被打断时不再跳回原位；大纲常驻画布左侧，可收起为左上角的浮动按钮；工具栏合并为一个“框选模式”开关；展开、折叠分支改用专门的图标。

- `QuireSlider` takes `hideLabel` for sliders placed under a field name of their own: the label stays as the thumb's accessible name but is not shown, and the header row disappears when the value is hidden too.

  `QuireSlider` 新增 `hideLabel`，用于外层已有字段名的滑块：标签仍作为滑块的无障碍名称，但不再显示；同时隐藏数值时不再占用表头行。

- A Splitter with `bordered` set to false also drops its page fill, on the root and its panels, so an application shell keeps its own surfaces. Bordered splitters look as before.

  `bordered` 设为 false 的 Splitter 同时去掉根与面板的底色，应用外壳保留自己的外观；带外框的 Splitter 外观不变。

- Toolbar now patches only the entries that changed: entries a host keeps by identity are skipped on re-render, and plain actions and toggles no longer redraw when only the context changes.

  工具栏只更新有变化的条目：宿主沿用原对象的条目在重渲染时跳过，普通按钮和开关在只有上下文变化时也不再重绘。

- A pressed toolbar split button now shows its pressed background across the whole button, arrow included.

  工具栏拆分按钮按下时，整个按钮（含下拉箭头）都显示按下背景。

- Vertical scroll areas fit their content to the viewport width, so long rows truncate instead of being cut off without a scrollbar.

  纵向滚动区域的内容宽度跟随视口，过长的行会省略显示，不再被截断且无法横向滚动。

## 0.1.0

### Patch Changes

- The block drag handle's appearance now ships with the UnoCSS preset instead of a component stylesheet, so its type mark and grip sit on the chip's centre line in every host. Hosts that consume the built `@quirekit/ui` package no longer render the marks three pixels high with a default outline button.

  块拖动手柄的外观改由 UnoCSS 预设提供，不再依赖组件自带的样式表，类型图标与拖动点在所有宿主中都位于手柄的中线上。使用 `@quirekit/ui` 构建产物的宿主不再出现图标偏高三像素、按钮带默认描边的问题。

- Show a filled stop control, keep multiline drafts editable during generation, and show answer code expanded. Chat preserves partial and historical replies, reports skipped edits and confirmed document changes in tool summaries, and lets users return an interrupted request to their draft.

  聊天生成时显示实心停止按钮并支持继续编辑多行草稿，回复中的代码默认展开。聊天面板保留中断和历史回复，在工具摘要中区分未执行的编辑、已写入的修改和结果未确认的操作，并支持将中断的原请求取回草稿。

- Refresh the document chat workspace in Classic and Markdown editors. Suggested tasks lead into an editable draft, and queued requests share the composer with model controls. Change reviews distinguish old and new text and let readers inspect accompanying formatting. Desktop text bubbles keep their copy action alongside the message, and the jump-to-latest button appears only when there is content below.

  更新 Classic 和 Markdown 编辑器的文档对话面板。任务建议可直接填入草稿，待发送请求和模型控件共用输入区。审阅卡区分修改前后的文字，附带的格式明细可展开查看。桌面端文字气泡的复制操作移到消息旁，只有下方还有内容时才显示回到最新按钮。

- The Classic edit bar puts undo and redo in the top bar, lists pictures, tables and links first under Insert, fills its panels with the desktop ribbon controls, opens font and size choices from the bottom; contributions can set `mobileOrder` and an item-level `mobile` placement.

  Classic 编辑栏把撤销、重做放到顶栏，插入面板先列图片、表格、链接，面板沿用桌面控件外观并连续排满，字体与字号从底部弹出选择；贡献可声明 `mobileOrder` 与控件级的 `mobile` 归属。

- On narrow screens Classic replaces its ribbon with the shared edit bar: Text, Paragraph and Insert open panels in the keyboard's place, every other task sits under More, and ribbon groups can declare `mobile: "text" | "paragraph"` to join a panel.

  窄屏下 Classic 用公共编辑栏取代功能区：文本、段落、插入打开的面板占用键盘的位置，其余页签放在“更多”里；功能区分组可用 `mobile: "text" | "paragraph"` 归入对应面板。

- Add a dedicated `documentOutline` icon and use it for every outline entry, so the outline no longer shares the tree icon with mind maps. Quire Mind shows its own mind-map mark.

  新增专用的 `documentOutline` 大纲图标，所有大纲入口改用它，不再与思维导图共用树形图标；Quire Mind 的标识改用思维导图图标。

- Make the flowchart editor direct: text and shape settings apply as you change them, new shapes open their text for typing, Enter or Escape finishes text editing, the context, arrange and connector menus show only what applies, the toolbar drops split color buttons and the drawing-style menu (now under File), and shortcuts show the viewer's own modifier key. Disabled menu submenus keep their disclosure mark.

  流程图编辑器改为直接编辑：文字与图形设置改动即生效，新建图形直接进入文字输入，Enter 或 Escape 完成文字编辑；右键、排列与连线菜单只显示可用的常用项；工具栏去掉拆分的颜色按钮，绘制风格移入“文件”菜单；快捷键按系统只显示一种修饰键。禁用的子菜单保留展开标记。

- The block handle stays in place while an input method is composing instead of disappearing until the text is committed; drags and menus wait for the composition to end. The handle also keeps its own size and corner radius, so a host theme with larger control heights or rounder surfaces no longer turns it into a pill.

  输入法组合期间块手柄保持显示，不再等到上屏才重新出现；拖动和菜单在组合结束后恢复。手柄的尺寸和圆角改为固定值，宿主主题调大控件高度或圆角时不再变成胶囊形。

- The insert button on empty lines keeps the same fixed size and corner radius as the block handle, so a host theme with larger control heights or rounder surfaces no longer turns it into a circle or shifts it off the line's center. Both rail buttons sit 4px further left, leaving a gap before the active block's background. `quireBlockHandleRadius` is exported for rail buttons that sit next to the handle.

  空行的插入按钮改用和块手柄相同的固定尺寸与圆角，宿主主题调大控件高度或圆角时不再变成圆形，也不再偏离行中心。块手柄和插入按钮整体左移 4px，不再贴着当前块的背景。新增导出 `quireBlockHandleRadius`，供手柄旁的边栏按钮使用。

- `QuireMenuGroup` titles accept `leading` and `trailing` slots, so a group can show its own mark before the title and a short status such as "Signed in" after it. The title truncates before the status does, and keyboard navigation and the accessible name still use `label` only.

  `QuireMenuGroup` 的分组标题新增 `leading` 和 `trailing` 插槽，可以在标题前放这一组的标记、在标题后放“已登录”这类简短状态。标题过长时先省略标题，状态完整显示；键盘导航和可访问名称仍只用 `label`。

- The mind map toolbar now opens templates, import, export and print from a leading ☰ file menu, keeps text only on "Add child", and shows the other tools as icons. New child and sibling topics open in text editing right away, the header can be hidden with `header: false`, and shortcuts show platform keys through the shared `formatQuireKitShortcut`.

  思维导图工具栏把模板、导入、导出和打印收进最左侧的 ☰ 文件菜单，只有“子主题”保留文字，其余按钮改为图标。新建子主题和同级主题后直接进入文字编辑；可用 `header: false` 隐藏标题栏；快捷键经共用的 `formatQuireKitShortcut` 按平台显示。

- Reuse the shared SVG surface and bounded font outlines for OFD text, paths, decorations, and selection while preserving native transforms and clipping. Expose isolated outline and formatting entry points, and share searchable document-font fields with Classic. Retain control focus during font updates and restore the text selection when returning from settings after undo/redo. Keep controlled Combobox labels in sync when asynchronous selections update their values and options together.

  OFD 文字、路径、装饰与选区复用公共 SVG 绘制和有界字形轮廓缓存，保留原生变换及裁剪。提供独立的轮廓与格式控件入口，与 Classic 共用可搜索的文档字体字段；字体更新时保留设置控件焦点，撤销重做后关闭设置恢复原文字选区。受控 Combobox 在异步选择同时更新值和选项后保持正确标签。

- `@quirekit/ui` no longer exports `./styles.css`: component styles come from `@quirekit/unocss-preset`, either as the precompiled `@quirekit/unocss-preset/quirekit.css` or through `presetQuireKit()`, and the export pointed at a file the build no longer produces. The MD Editor setup examples import `quirekit.css` instead.

  `@quirekit/ui` 不再导出 `./styles.css`：组件样式由 `@quirekit/unocss-preset` 提供，可以引入预编译的 `@quirekit/unocss-preset/quirekit.css`，也可以使用 `presetQuireKit()`；原来的导出指向一个构建已不再生成的文件。MD Editor 的接入示例改为引入 `quirekit.css`。

- Add `QuireEditBar`, a mobile edit bar whose panels take the keyboard's place, drawn with the same Toolbar controls as the desktop toolbar at a compact touch size; panel controls flow across groups and fill every full line.

  新增移动端编辑栏 `QuireEditBar`，点开的面板占用键盘的位置；面板沿用桌面工具栏的控件外观，按桌面比例放大到 40px，控件跨分组连续排布并排满每行。

- Add a Markdown icon and redraw the mind map icon as a root with branching topics; Splitter can drop its frame and radius with `bordered: false` when it lays out an application shell.

  新增 Markdown 图标，思维导图图标改为根节点向外分支的样式；分栏组件可用 `bordered: false` 去掉外框与圆角，用来铺满应用外壳。

- The task panel and the action directory get their layout from the style preset instead of component stylesheets, so hosts that use the built package lay them out correctly; a test keeps components under `@quirekit/ui/vue` free of `<style>` blocks.

  任务面板与操作目录的布局改由样式预设提供，不再写在组件样式里，使用构建产物的宿主也能正确排版；新增测试，保证 `@quirekit/ui/vue` 下的组件不带 `<style>` 块。

- Toolbar menus, selectors and popup disclosures can open as bottom sheets with `popupPresentation="bottom"`; the edit bar uses it for every second-level choice.

  Toolbar 的菜单、选择器和带弹层的展开按钮可用 `popupPresentation="bottom"` 从底部弹出；编辑栏的二级选择都采用这种方式。

- Toolbar entries accept `mobile: false` to stay out of mobile mode, in single-row items, groups and rows alike.

  Toolbar 条目支持 `mobile: false`：移动模式下不显示该条目，单行、分组与多行布局一致。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

## 0.0.3

### Patch Changes

- Bundlers can now drop components an app does not use: importing only the theme and icon providers from `@quirekit/ui/vue` no longer pulls in the form controls, prose elements, file upload and tags input.

  打包工具现在可以剔除应用没用到的组件：只从 `@quirekit/ui/vue` 引入主题和图标提供器时，不再连带打包表单控件、排版元素、文件上传和标签输入。

## 0.0.2

### Patch Changes

- Comment card buttons explain themselves with tooltips, and `QuireCommentAction` provides the same button for host actions.

  评论卡片上的按钮现在用 Tooltip 说明用途，`QuireCommentAction` 为应用自己的按钮提供相同的样式和提示。

- Coordinate rounded Segmented tracks with the selection radius and track inset, so custom themes with large group radii retain a consistent nested contour. Keep the optional square shape.

  圆角 Segmented 的外轨道半径与选中块、轨道内缩距离配对，使分组圆角较大的自定义主题仍保持协调的嵌套轮廓，保留可选直角外形。

- Hosts can add their own buttons to comment cards with the `actions` option of `mdComments`, and `QuireCommentThread` gains an `actions` slot in its header.

  应用可以通过 `mdComments` 的 `actions` 选项在评论卡片上添加自己的按钮，`QuireCommentThread` 的卡片头部也新增了 `actions` 插槽。

- MD Editor adds keyboard shortcuts for inline formats, headings, lists and the code block, shows each shortcut in the toolbar tooltips, and opens a shortcut reference with Mod-/ or the toolbar's keyboard button. Toolbar entries and Tooltip content accept a `shortcut` to display.

  MD 编辑器为行内格式、标题、列表和代码块加上快捷键，工具栏提示显示对应按键，按 Mod-/ 或点工具栏的键盘按钮可打开快捷键一览。工具栏条目与 Tooltip 内容新增 `shortcut` 用于显示按键。

- The README now shows the full standalone setup: the shared stylesheet, the icon and theme providers, and what single-script bundles must include.

  README 补充了不依赖现有应用的完整接入方式：公共样式、图标和主题 Provider，以及打包成单个脚本时需要包含的内容。

- Add a pill shape to Segmented that gives the track, selection indicator and hover surfaces complete semicircular ends. Keep the existing rounded-rectangle default and optional square appearance.

  新增 Segmented 胶囊外形，使轨道、选中块与悬浮区域的两端均呈完整半圆，保留现有圆角矩形默认值与可选直角外观。

- Add a plain Accordion variant that groups items with spacing instead of an outer frame and separators, while preserving keyboard navigation and the existing outlined default.

  新增 Accordion 无框外观，以间距代替外框和条目分隔线，保留键盘导航与现有默认描边外观。保留共享的键盘焦点反馈。

- Select items accept a `shortcut` shown beside the label, and MD Editor's text style menu lists the heading shortcuts.

  Select 选项新增 `shortcut`，显示在名称旁；MD 编辑器的文字样式菜单列出各级标题的快捷键。

- Add an opt-in square shape to Segmented so its track, selection indicator and hover surfaces share straight corners, while preserving the themed rounded default and existing interaction behavior.

  新增 Segmented 可选直角外形，使轨道、选中块与悬浮区域统一使用直角，保留现有主题圆角默认值和交互行为。

- Export `@quirekit/ui/styles.css` so the block handle and other components with their own styles render correctly from the published package.

  导出 `@quirekit/ui/styles.css`，使块手柄等自带样式的组件在发布包中也能正确显示。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

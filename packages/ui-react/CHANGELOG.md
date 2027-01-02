# @quirekit/ui-react

## 0.5.4

### Patch Changes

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

- Menus, selects, comboboxes, color pickers and popovers opened inside another overlay now appear above it in Vue and React, whatever order they mount in. A popover opened from a menu item stays open when that menu closes, Escape closes only the submenu, and a closing menu no longer takes focus back from the editor or dialog a command moved to. Requires Ark UI 5.40.3 or later. Field errors are now referenced through `aria-describedby`.

  在其他浮层里打开的菜单、选择列表、搜索选择、颜色选择和气泡会始终显示在上层，Vue 与 React 一致，不受挂载顺序影响。从菜单项打开的气泡不再随菜单一起关闭；Escape 只关闭当前子菜单；命令把焦点交给编辑器或对话框后，菜单关闭时不会再抢回。需要 Ark UI 5.40.3 或以上版本。字段的错误说明改由 `aria-describedby` 关联。

- Tabs can be closed in Vue and React. Set `closable` on an item to show a close button; middle click and Delete also request closing, and the neighbouring tab takes over once you remove the item. File icons now cover block documents, mind maps and whiteboards. Notes, sticky notes and notes pages have their own icons across the editors; the former notebook names still resolve to them.

  Vue 与 React 的页签支持关闭。给页签设置 `closable` 即显示关闭按钮，也可以用鼠标中键或 Delete 键关闭；移除该项后由相邻页签接替选中。文件图标新增块编辑文档、思维导图和白板三类。各编辑器的注释、便签和备注页换用各自的图标，原来的 notebook 名称仍可使用。

## 0.5.0

### Patch Changes

- The assistant panel shows less noise and explains more. Compactions leave a marker that opens to the summary, the requests and the plan kept, with sizes before and after. Thinking, reading and editing steps share one line with their total time, while failed steps stay visible. Inserting a section counts as one change instead of also listing every renumbered section. A review that closed without a decision says whether its edits were written and what to do next. The header keeps the title, a new conversation and one menu; files, answer preferences, and context and usage have their own dialogs.

  AI 助手面板更简洁，也把结果说得更清楚。压缩后会留下标记，展开可看摘要、保留的原话和计划，并显示压缩前后大小。思考、读取和修改合并成一行并显示总用时，失败的步骤仍单独显示。新增一节只算一处修改，不再把后面重新编号的节也算进去。未经决定就关闭的审阅会说明修改有没有写入、接下来怎么做。顶栏只留标题、新对话和一个菜单，对话资料、回答偏好、上下文与用量各有自己的对话框。

- Popover close icons align with the title. Combobox clear and expand controls are easier to distinguish. Touch users can tap the corners of field actions and color swatches, and the current and no-color samples line up on mobile.

  浮层关闭图标与标题居中对齐，组合框的清除和展开按钮更容易区分。触屏上可以点按输入框操作按钮和色块的四角，手机选色面板中的当前颜色与无颜色示例左对齐。

- Share font, size and color selection rules between the two block editor toolbars. Keep the palette open while returning from precise color input and commit the active channel before leaving the touch editor.

  块编辑器的 Vue 和 React 工具栏共用字体、字号和颜色的选区校验。退出精细选色时保留色板，触屏版在返回色板前确认当前输入框的颜色。

- Plain text in the details of a chat tool now wraps, so a line can be read without scrolling sideways. JSON and other code keeps its lines. The copy button no longer covers the end of wrapped code.

  对话中工具详情里的普通文字会自动换行，不用左右滚动就能读完一行；JSON 等代码保持原行。复制按钮不再压住换行内容的行尾。

- React checkboxes now forward inert and aria-hidden to the root label. A decorative preview can sit beside its action without an extra focus target or a wrapper.

  React 复选框现在将 inert 和 aria-hidden 传给根标签。操作按钮旁的状态预览可直接使用复选框，无需增加焦点或包装元素。

- React Classic now supports the same document block handles and keyboard menu as Vue. Drag blocks, change heading styles, move or insert content and undo changes. Both menus use the document’s style registry, bilingual insert search and selection rules for captions and comments. Opening a nested picker over the mouse pointer with the keyboard keeps its parent menus open.

  React Classic 支持与 Vue 相同的正文块手柄和快捷键菜单，可拖动块、切换标题样式、移动或插入内容并撤销操作。两端共用文档样式注册表、双语插入搜索，以及题注和批注的选区判断。用键盘打开多级选择器时，即使新面板盖住鼠标位置，父菜单也会保持打开。

- Deleting text now removes the comments it fully contained, as Word does: a comment goes with its replies once every anchor is deleted, one undo brings it back, and cut and paste, partial deletion, tracked deletion until accepted and comments imported without anchors keep it. Deleting a section also removes the headers and footers only it used, so select-all delete no longer leaves hidden header text behind for proofing. The status bar word count leaves out headers, footers and comments. A confirmation dialog opened from a menu item no longer closes as the menu closes, so deleting a comment works again after a cancelled first attempt.

  删除正文时会像 Word 一样移除被完全删掉的批注：一条批注的锚点全部删除后，批注连同回复一起移除，一次撤销即可恢复；剪切后粘贴、只删一部分、修订模式下的删除（接受前）以及导入时就没有锚点的批注都会保留。删除一节时也会移除只有该节使用的页眉页脚，全选删除后不再留下看不见的页眉文字被校对。状态栏字数不再计入页眉、页脚和批注。从菜单项打开的确认框不会再随菜单关闭而一起关掉，取消过一次后再删除批注也能正常弹出确认。

- ClassicEditor and ClassicEditorWorkspace now accept a shared preset for document extensions, a native React ribbon and on-demand file operations. The default editor stays lightweight. Collapsed menus and split buttons respect the React toolbar’s bottom sheet setting. Page controls, browser fonts and embedded drawing previews can reuse the same editor UI helpers across frameworks.

  ClassicEditor 和 ClassicEditorWorkspace 可通过同一预设装配文档扩展、原生 React 功能区和按需加载的文件操作。默认编辑器继续使用轻量配置。React 工具栏折叠后的菜单和拆分按钮沿用底部弹出设置。两端可复用页面设置、浏览器字体和嵌入绘图预览的公共逻辑。

- Classic shares its font loading, page layout, zoom and outline tracking between Vue and React. The React workspace keeps the review column aligned with the paper, uses the same touch editing tasks and shows symbol and rule choices from the shared models.

  Classic 在 Vue 和 React 间复用字体加载、页面布局、缩放与大纲跟随逻辑。React 工作区的修订栏跟随纸张定位，手机端复用编辑任务栏，符号和分隔线选项来自同一份数据。

- Tapping a command in Safari now runs it once and keeps the search field focused while the list stays open.

  在 Safari 中轻点命令即可执行一次，列表保持打开时搜索框仍有焦点。

- React comment threads accept a ref, positioning and accessibility attributes through `rootProps` on the existing article. Hosts can measure the card without adding a wrapper.

  React 批注线程支持通过 `rootProps` 给原有卡片传入引用、定位及无障碍属性。宿主可以直接测量卡片，无需增加容器。

- The content-control menu lists short names, and its three display choices are one row, "Control display", that shows the current choice. Pick one and the menu closes. "Block rich-text" is now "Rich-text paragraph"; screen readers, dialogs and errors keep the full names. `QuireCommandList` rows accept `accessibleLabel`, `value` and `children`: options open beside the row on a wide layout and replace the list, with a way back, on a phone.

  内容控件菜单改用短名，三项显示设置收成一行“控件显示”，行尾写着当前选项，选中即生效并关闭菜单。“块级富文本”改叫“整段富文本”；读屏、对话框和出错提示仍用全称。`QuireCommandList` 的条目可用 `accessibleLabel`、`value` 和 `children`：下一级选项在宽屏从旁边弹出，在手机上原处换页并可返回。

- Keep Vue and React drawers open when iPhone Mirroring sends an off-screen mouse press before a tap inside the drawer. Tapping the backdrop still closes dismissible drawers. Stabilize the mobile Font Hub layout when editing a tested source address.

  修复 iPhone 镜像在触摸前发送屏幕外鼠标事件，导致点按面板内控件时 Vue 和 React 抽屉意外关闭的问题。允许点击遮罩关闭的抽屉仍可正常关闭。修复移动端字体中心重新编辑已测试的字体源地址时面板高度跳动的问题。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- React inspector sections preserve their standard styling when a host passes additional layout classes.

  React 属性面板中的分组支持追加布局类名，同时保留组件的默认样式。

- Changing the active tab from another control now scrolls the tab list horizontally to reveal it without moving the surrounding page.

  从其他控件切换选项卡时，标签列表会横向滚动到当前选项，外层页面的位置保持不变。

- React tree views now forward pointer presses to the tree root. Both Markdown outlines preserve the editor's focus when pressing a heading with the mouse, while leaving touch gestures, secondary clicks and clicks on the surrounding scroll area to the browser.

  React 树组件支持在树根节点接收指针按下事件。两端 Markdown 大纲现在都在鼠标按下标题时保留编辑器焦点，触摸手势、右键和外围滚动区域的点击仍由浏览器处理。

- Submenus opened with a pointer now highlight their first available command in React, so pressing Enter works immediately. Vue and React skip disabled entries and commands belonging to a nested menu when choosing the initial highlight.

  在 React 中用鼠标打开子菜单后，首个可用操作会自动高亮，按回车就能执行。Vue 与 React 选择初始高亮项时都会跳过禁用项和下级菜单中的操作。

- Use the same shape previews, color menu focus behavior and model settings in both editors. React Classic now supports reopening, editing and removing phonetic guides and East Asian text layouts, plus table styles, border settings and AutoFit. Markdown version dialogs report busy state consistently.

  两端共用形状预览、颜色菜单焦点处理和模型设置。React Classic 支持回填、编辑及移除拼音指南与中文排版，补齐表格样式、边框设置和自动调整。Markdown 版本对话框同步显示忙碌状态。

- React can edit text in imported OFD drawings, insert blocks with slash commands and drop saved signature artwork as ordinary pictures. Vue and React now share draft history and slash filtering. Portalled dialogs and pickers keep the active paragraph or cell while editing.

  React 支持接管外部 OFD 的图文、用斜杠插入内容、将已保存的签名外观拖入页面作为普通图片。Vue 与 React 共用草稿历史和斜杠筛选。操作弹窗与选择器时，保留正在编辑的段落或单元格。

- Toolbar toggles can now close the overflow panel with an explicit `overlayProps.closeOnSelect` handoff. Other toggles stay open for further adjustments.

  工具栏开关项可通过 `overlayProps.closeOnSelect` 明确指定操作后收起更多面板。其他开关仍可在面板内连续调整。

- Edit original PDF text, adjust paragraph boundaries and recognize scanned pages in React. Both workspaces use the same text bindings, revision checks, OCR results, file storage and page controls. Local file pickers respect cancellation and signed documents retain their review restrictions.

  React 支持修改 PDF 原文、调整段落边界和识别扫描页。两端共用原文绑定、修订校验、识别结果、文件保存和翻页控件。取消本地文件选择会保留当前文档，已签名文档遵守原有批注权限。

- Shortcuts read the same everywhere: `⌘⇧S` on a Mac, `Ctrl+Shift+S` elsewhere. `QuireKbd`, menus and tooltips share the rule, and `Mod` stands for the platform's command key. In Classic, alignment buttons and ⌘L / ⌘R now name and use the side of the page in right-to-left paragraphs too. Page background swatches have color names, the breaks menu says which group inserts a break and which changes where the current section starts, and "Distribute columns" and "Same as previous" are used throughout.

  快捷键写法统一：Mac 用 `⌘⇧S`，其他系统用 `Ctrl+Shift+S`；`QuireKbd`、菜单和提示共用同一规则，`Mod` 代表平台命令键。Classic 里从右到左的段落，对齐按钮和 ⌘L、⌘R 也按页面左右命名和生效。页面背景色块有了颜色名称，“分页”菜单写清哪组是插入分节符、哪组是修改本节起始位置，“平均分布各列”“与上一节相同”全部统一。

- Menus opened at the pointer, such as context menus, now use all the free height of the window and scroll only when they cannot fit, and pressing Escape returns focus to where it was before the menu opened, so the caret and selection stay put.

  在指针处打开的菜单（如右键菜单）会用满窗口里的空余高度，放不下时才滚动；按 Esc 关闭后焦点回到打开前的位置，光标和选区不变。

- Use the same tab definitions and popup presentation for presentation ribbons and selection tools. Toolbar galleries can now apply their own menu spacing without a competing inline padding rule.

  演示文稿共用功能区页签定义和选区工具栏的弹层展示逻辑。自定义工具面板可直接使用菜单间距，避免行内样式覆盖组件设置。

- Vue and React now share custom slide show editing, slide order and rename validation. React reports duplicate names, preserves text composition and supports double-clicking a checkbox label to add a slide. Vue consumers can bundle the form controls without installing additional developer tools.

  Vue 与 React 共用自定义放映编辑、页序管理和重命名校验。React 会提示名称重复，在输入法选词时保留输入框，并支持双击复选框标签添加幻灯片。Vue 项目打包表单控件时无需另装开发工具。

- React checkboxes and switches now forward data attributes and inline styles to their visible labels. Markdown task markers retain their prose styling boundary, and block task checkboxes respect the document's list indentation.

  React 的复选框和开关会把数据属性与内联样式传给可见标签。Markdown 任务标记保留独立于正文的样式，块编辑器的任务复选框按文档列表缩进对齐。

- Controlled choice and preset pickers now commit once and close when the host synchronously updates their value during submission. Replacing the value during a pending asynchronous submission still cancels stale work.

  受控选项和预设选择器在宿主同步更新提交值时会正常提交一次并关闭。异步提交期间外部替换选中值时，仍会取消过期请求。

- The React inspector accepts a custom class. The signing pane and its placement controls now use the same layout, slots and actions as Vue.

  React 属性面板支持传入类名。签署面板、章位列表与放置控件统一使用 Vue 端已有的布局、插槽和操作。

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

- Buttons at the bottom of phone panels widen to fit a long label instead of letting it overflow, and wrap to a second row when a row cannot hold them.

  手机面板底部的按钮文字较长时会按文字加宽，不再溢出；一行放不下时换到第二行。

- React task panel triggers now occupy the same toolbar slot as Vue controls, so touch buttons keep their intended width.

  React 任务面板的触发按钮直接占用与 Vue 控件相同的工具栏位置，触屏按钮不再变窄。

- Keep the autofocus target available to dialog and drawer focus managers, skipping disabled inputs. Match required label spacing across frameworks.

  对话框和抽屉打开时可识别指定自动聚焦的输入框，并跳过禁用项。统一两端必填标记与标签间距。

- Fix overlapping touch targets in WebKit toolbars. Tapping the whiteboard brush picker now opens the brush list even when a line width control sits beside it.

  修复 WebKit 浏览器中工具栏触控区重叠的问题。在白板上点按笔刷选择器时会打开笔刷列表，不再误开相邻的线宽菜单。

- Toolbar and menu separators no longer reuse action keys. Repeated tab changes preserve the intended controls, spacing and overflow calculations in both frameworks.

  工具栏和菜单的分隔符使用独立的渲染标识。两个框架反复切换选项卡后都会保留正确的控件、间距与溢出计算。

- Bottom sheets on phones say what leaving does: Done when changes already apply, Cancel when nothing has been written yet. Apply now sits beside Cancel at the bottom of the sheet. Toolbar entries can declare `dismissal`, and custom panels place their own confirming buttons with `QuireToolbarSheetActions`. `externalCancel` on the React document grid panel is removed.

  手机底部面板的按钮说明离开后会怎样：改动点了就生效时显示“完成”，还没有写入时显示“取消”；“应用”与“取消”并排放在面板底部。工具栏条目可用 `dismissal` 声明，自定义面板用 `QuireToolbarSheetActions` 放置确认按钮。React 文档网格面板的 `externalCancel` 已移除。

- The selected white swatch in the color palette now shows its selection ring in the strong border color, so it stays visible on a light panel.

  颜色面板里选中白色色块时，选中外圈改用强边框色，在浅色面板上也看得见。

## 0.4.0

### Patch Changes

- Align close icons with panel headings and the content edge in Vue and React. Dialogs, drawers, popovers and pickers keep a generous invisible hit area without adding padding around the icon.

  Vue 和 React 的弹窗、抽屉、浮层和选择面板统一将关闭图标与标题及内容边线对齐。图标去掉额外内边距，保留透明点击区。

- Vue and React attachments keep short version labels and extensions visible when space allows while preserving the full name for copying. Statistic can reserve space for a changing count with `reserveValue` so the unit stays in place as digits or separators appear.

  Vue 和 React 的附件在空间允许时保留短版本号和扩展名，复制时仍能得到完整文件名。Statistic 可通过 `reserveValue` 为动态计数预留宽度，减少位数变化或出现分组符时单位的移动。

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

- Desktop PresetPicker, ChoicePicker and TaskPanel popups now follow their trigger or explicit anchor when a surrounding container scrolls.

  React 桌面端的 PresetPicker、ChoicePicker 和 TaskPanel 浮层在外层容器滚动时，会跟随触发按钮或指定的锚点移动。

- Vue and React now share tighter vertical spacing for touch panels, cards, table cells and lists. Bottom drawer forms keep mouse controls compact and preserve 44px touch targets. Panel actions and inputs remain distinct in dark mode. Embedded calendars fit all seven columns in narrow containers.

  Vue 和 React 统一收紧触屏面板、卡片、表格和列表的纵向留白。底部抽屉的表单控件在鼠标操作时沿用所选尺寸，触屏操作保留 44px 命中区。深色面板里的输入框和按钮更容易辨认，内嵌日历在窄容器内完整显示七列。

- Use 36px buttons in the mobile EditBar and its command panels. Standalone actions keep a 44px touch target, and the panels wrap without horizontal scroll arrows.

  移动编辑栏和命令面板的按钮默认高 36px，独立按钮保留 44px 点击区。面板按行换行，避免出现横向滚动箭头。

- Editable now looks like plain text by default: hovering adds no background, the text can be selected and copied, and only the pencil icon next to it starts editing. Set `variant="block"` for the previous block that highlights on hover and edits from any point. An explicit `activationMode` still takes precedence.

  行内编辑默认显示为普通文字：悬停没有背景，文字可以选中复制，只有右侧的铅笔图标进入编辑。需要原来悬停有浅底、点任意位置编辑的整块形式，设置 `variant="block"`。显式传入的 `activationMode` 仍然优先。

- Floating selection toolbars now have a thin theme border, keeping them visible against light pages. Shared controls handle paging, copy feedback, keyboard navigation, color swatches and empty states across editors. Flowchart properties stay open for consecutive edits, and diagram galleries support keyboard selection and preview.

  选区浮动工具栏增加随主题变化的细边框，在浅色纸面上也能看清边界。各编辑器统一使用公共分页、复制反馈、键盘导航、色板和空状态控件。流程图属性面板支持连续修改，流程图与思维导图模板库支持键盘选择和预览。

- Spreadsheet and presentation color controls now follow the interface language for labels, options and reset actions. In Vue and React, mobile color pickers reopen on the preset palette even when the previous drawer is still closing.

  表格与演示稿的颜色控件会按界面语言显示标题、选项和重置操作。Vue 和 React 的手机选色面板在关闭动画结束前也能立即重开，并回到快捷色板。

- Editor panels now share bookmark lists, link actions, expandable sections and form controls. Spreadsheet formatting uses the common color picker, and OFD measurements support decimal entry. Vue and React tree items expose a single accessible name for each node.

  编辑器面板统一复用书签列表、链接操作、折叠区和表单控件。表格条件格式使用通用取色器，OFD 尺寸字段支持小数输入。Vue 和 React 的树节点都只向读屏软件提供一次节点名称。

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

- Use the full QuireKit control library in React 19 through `@quirekit/ui-react`, including forms, menus, configured toolbars, media, prose and chat controls. Import `@quirekit/ui-react/styles.css` once. The React package runs without Vue. Both adapters share styles and interaction rules, and React examples now include live TSX and generated API documentation.

  新增 React 19 原生组件库 `@quirekit/ui-react`，覆盖表单、菜单、配置式工具栏、媒体、排版和聊天等全部公共组件。应用引入一次 `@quirekit/ui-react/styles.css` 即可使用，无需安装 Vue。两端共用样式和交互规则，React 文档提供可运行的 TSX 示例和自动生成的 API。

- In Vue and React menus, pressing Escape twice in quick succession closes the submenu first, then the parent menu and returns focus to the trigger.

  在 Vue 和 React 的多级菜单中快速连按两次 Esc，第一次关闭子菜单，第二次关闭父菜单并将焦点还给触发按钮。

- FileIcon now shows the OFD badge for files with an OFD media type even when the filename has no recognizable extension.

  文件名缺少可识别的扩展名时，FileIcon 现在也能根据文件的媒体类型显示 OFD 图标。

- Open color pickers in a single bottom drawer on phones. The precision editor keeps a labeled path back to the palette. Panels with a title use a left chevron with an accessible name, and dialogs can place navigation before the title.

  手机选色从底部打开，快捷色板与精确选色共用一个面板。精确选色保留“返回快捷颜色”文字。有标题的面板用左折角图标返回并保留辅助名称，弹窗支持在标题前放置导航按钮。

- Share overlay spacing tokens across Vue and React. Keep search fields and results aligned in hierarchical pickers, remove nested list padding in selection panels, and align calendar and clock rows with more room below the actions.

  Vue 和 React 共用浮层间距 Token。层级选择器的搜索框与结果列表保持对齐，带标题的选择面板消除重复留白。日期与时间逐行对齐，底部操作栏留出更多空间。

- Date and time pickers, including their range forms, now open from a press anywhere in the field and no longer accept typing by default. Pressing the start or end value edits that side first, the clear button only clears, and focus returns to the field after closing. Set `editable` to allow typed values; `DateInput` and `TimeInput` are unchanged. In the OFD editor, choosing a date with the keyboard inside a content control dialog now works on the first opening.

  日期、时间选择器及其范围形式现在点击框内任意位置即可打开面板，默认不再接受键入。点击开始或结束的值会先编辑对应一侧，清除按钮只负责清除，关闭后焦点回到输入框。需要键入时设置 `editable`；`DateInput` 和 `TimeInput` 保持不变。OFD 编辑器的内容控件对话框首次打开日历时，也可以直接用键盘选择日期。

- Vue and React now default shared controls to 28px (`md`). The five heights are 24, 26, 28, 32 and 36px. To preserve the previous heights of explicit `sm`, `md` and `lg` controls, use `md`, `lg` and `xl` respectively. The old 40px `xl` has no direct equivalent. Text actions use regular type without horizontal padding or an underline. Link actions keep a thin underline, and secondary actions have a soft fill. Preview tabs share one frame and embedded source opens immediately. Document code fences still start collapsed. Inline checkboxes preserve paragraph markup, touch time pickers keep the confirmation target reachable, and Vue popovers accept a maximum height.

  Vue 和 React 的通用控件默认采用 28px 的 `md`。五档高度依次为 24、26、28、32、36px。显式使用旧 `sm`、`md`、`lg` 的页面若需保持原高度，请分别改用 `md`、`lg`、`xl`。旧版 40px 的 `xl` 没有直接对应档位。文字命令使用常规字重，去掉横向内距和下划线。行内动作保留细下划线，次操作使用柔和底色。预览和源码共用外框，嵌入式源码默认展开，正文代码块仍默认收起。段内复选框保留段落结构，触屏时间选择器扩大确认热区，Vue 浮层支持指定最大高度。

- Add a divided Accordion variant and a responsive `qk-statistic-group` layout for Vue and React. Attachment lists now separate adjacent files with a single rule. Plain Descriptions align labels across columns when values include actions.

  Vue 和 React 的折叠面板新增仅显示分隔线的 `divided` 外观，统计组可通过 `qk-statistic-group` 随容器宽度切换布局。附件列表只在相邻文件间显示分隔线。无分隔线的横向详情中，行内操作不再导致各列标签错位。

- Clear, reveal and open marks inside text, search, combobox, tree, cascader, tag, password, date and time fields now share one look: an icon with no background or border in any state, which only darkens on hover. Fields keep room for the mark, so text no longer shifts when it appears, and long text is shortened before it.

  文本、搜索、组合框、树选择、级联、标签、密码和日期时间框里的清除、显示密码和打开图标统一为纯图标：任何状态都没有底色和边线，悬停只加深图标颜色。输入框始终为图标留位，图标出现或消失时文字不再移动，长文字在它之前截断。

- Rating stars now default to golden yellow. Set the `color` prop to a CSS color or variable to customize filled stars and hover previews in Vue and React. Disabled ratings stay neutral.

  Vue 和 React 的 Rating 评分星标默认改为金黄色。可通过 `color` 传入 CSS 颜色或变量，自定义已选星标与悬停预览的颜色。禁用状态保留灰色。

- React Editable now keeps the current draft when a custom action receives focus. Custom Save and Cancel buttons can finish the edit before the configured outside-interaction behavior takes effect.

  React 行内编辑器现在会在自定义按钮获得焦点时保留当前草稿，确保保存和取消操作正常执行。点击编辑器外部仍遵循既有的提交设置。

- Use the same QuireKit components with React 18 or 19 and a matching React DOM version. Input refs, dialog focus, attachment removal and message navigation work on both versions. A successful asynchronous picker submission no longer triggers a cancellation callback on React 18.

  QuireKit 组件现支持 React 18 和 19，请搭配相同版本的 React DOM。两个版本均支持输入框引用、弹窗回焦、移除附件后的焦点恢复和消息定位。修复了 React 18 下选择器异步提交成功后额外触发取消回调的问题。

- React file menus and touch toolbars now display file formats, export scope and unavailable actions consistently. A Select with `toolbarItem` participates in horizontal toolbar navigation without changing its value when moving between commands.

  React 文件菜单和触控工具栏现在会一致地展示文件格式、导出范围和操作不可用的原因。为 Select 设置 `toolbarItem` 后，可用方向键在水平工具栏的命令间移动，选中值保持不变。

- React popovers can keep their aligned edge when they flip, and preset galleries support dragging enabled cards with actions. React also exposes `useClipboardAction` for custom copy controls. Pressing Escape in a submenu now returns focus to its parent. Both adapters share the same placement helper.

  React 浮层翻转时可以保留原来的对齐端，预设图库支持拖动带操作且未禁用的卡片。React 还提供了 `useClipboardAction`，方便自定义复制控件。在子菜单按 Esc 会将焦点交还父菜单。React 和 Vue 共用同一套浮层方位计算。

- Export the shared toolbar span helpers from the React entry point so custom layouts can measure entries and rows using the same rules as the toolbar.

  React 入口提供工具栏占位计算函数，自定义布局可以按工具栏的相同规则计算单项和整行占位。

- Drawers settle directly from a drag. Chat lists pause following before showing the jump control and use closer spacing on small screens. Standalone icon actions gain larger touch targets. Switch thumbs stay on track in RTL and are easier to see when off. Attached counts grow inward and short empty-state titles wrap more evenly.

  On narrow screens and touch devices, buttons use five visual sizes within reserved tap targets. Long button labels can wrap between icons. Inline copy icons stay compact. Buttons use their own press feedback without an extra browser highlight. Action sheet titles clear the drag handle.

  抽屉拖动后从松手位置停靠。消息列表先暂停跟随，再按阅读距离显示回到底部的按钮，窄屏消息间距更紧凑。独立图标按钮扩大触屏点击范围。开关滑块在从右向左布局中保持在轨道内，关闭时轮廓更清楚。角标向内增加位数，空状态短标题换行更均衡。

  窄屏和触屏按钮在预留的点击区域内按五档尺寸显示，长文案可在图标之间换行，行内复制图标保持紧凑。按钮保留自身按压反馈，去掉浏览器叠加的高亮。操作面板标题避开拖动手柄。

- Bottom drawers and action sheets now span the available width and align their content in a centered column. Narrow steps, tag fields and date-time controls reflow, common panels use tighter vertical spacing, and tree disclosures expose their name and state. Touch layouts give selection, split actions, media controls and navigation more room without enlarging the icons.

  底部抽屉和操作面板铺满可用宽度，内容在同一列居中对齐。步骤条、标签输入与日期时间控件在窄容器内重新排布，常用面板收紧纵向间距，树节点展开按钮提供可访问名称和状态。触屏下扩大候选、分裂按钮、媒体和导航的操作区域，保留图标尺寸。

- Vue and React theme providers now inherit local token and component overrides across nested scopes and portaled panels. Editors use scoped themes and dedicated control properties for touch menus, Markdown spacing and compact layouts.

  Vue 和 React 的主题提供器支持在嵌套区域和浮层中继承局部主题变量与组件配置。编辑器通过局部主题和组件属性统一设置触屏菜单、Markdown 间距和紧凑布局。

- Segmented no longer offers `shape="square"`. Use the default `rounded`, or `pill` for a fully rounded track and selection. Interfaces that need sharp corners can set the radius theme tokens to zero.

  Segmented 去掉了 `shape="square"`。请改用默认的 `rounded`，或用 `pill` 让轨道与选中块两端呈半圆；确实需要直角的界面可以把主题的圆角令牌设为零。

- Cascader now leaves 6px between the trigger and popup and between adjacent panels when space permits. Nested panels prefer the same side near screen edges. React restores the selected path on reopening. Cascader and TreeSelect align search fields and options with equal spacing around the divider.

  级联选择器在空间足够时为触发框和面板、相邻面板之间留出 6px 间距，靠近屏幕边缘时优先向同一侧展开。React 版重新打开时能正确显示已选路径。级联选择器和树选择器的搜索框与选项左右对齐，分割线上下留白相等。

- Worksheet tab colors and cell fills now share a mobile color sheet with a single navigation row, aligned fields and room for the on-screen keyboard. Custom tab colors still require confirmation. Vue and React expose QuireColorPickerSheet for custom workflows, and React now includes useQuireNarrowLayout.

  工作表标签和单元格填充共用手机选色面板。返回和关闭排在同一行，格式与颜色值等高，键盘弹出后保持输入框可见。自定义标签颜色仍需确认。Vue 和 React 都提供 QuireColorPickerSheet，React 补齐了 useQuireNarrowLayout。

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

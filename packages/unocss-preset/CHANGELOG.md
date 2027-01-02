# @quirekit/unocss-preset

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

## 0.5.3

### Patch Changes

- Whiteboard file icons are amber instead of slate gray. Set `--qk-file-icon-whiteboard` to use another color.

  白板文件图标由灰色改为琥珀色。需要其他颜色时设置 `--qk-file-icon-whiteboard`。

## 0.5.2

## 0.5.1

### Patch Changes

- Menus, selects, comboboxes, color pickers and popovers opened inside another overlay now appear above it in Vue and React, whatever order they mount in. A popover opened from a menu item stays open when that menu closes, Escape closes only the submenu, and a closing menu no longer takes focus back from the editor or dialog a command moved to. Requires Ark UI 5.40.3 or later. Field errors are now referenced through `aria-describedby`.

  在其他浮层里打开的菜单、选择列表、搜索选择、颜色选择和气泡会始终显示在上层，Vue 与 React 一致，不受挂载顺序影响。从菜单项打开的气泡不再随菜单一起关闭；Escape 只关闭当前子菜单；命令把焦点交给编辑器或对话框后，菜单关闭时不会再抢回。需要 Ark UI 5.40.3 或以上版本。字段的错误说明改由 `aria-describedby` 关联。

- Tabs can be closed in Vue and React. Set `closable` on an item to show a close button; middle click and Delete also request closing, and the neighbouring tab takes over once you remove the item. File icons now cover block documents, mind maps and whiteboards. Notes, sticky notes and notes pages have their own icons across the editors; the former notebook names still resolve to them.

  Vue 与 React 的页签支持关闭。给页签设置 `closable` 即显示关闭按钮，也可以用鼠标中键或 Delete 键关闭；移除该项后由相邻页签接替选中。文件图标新增块编辑文档、思维导图和白板三类。各编辑器的注释、便签和备注页换用各自的图标，原来的 notebook 名称仍可使用。

## 0.5.0

### Patch Changes

- Reviews of assistant edits list a section it inserted, together with the empty paragraph that comes with it; before, such a section could be missing from the card. A compaction marker opens to your own words and the plan first, then a summary in your language without internal paragraph ids. Starting a compaction scrolls to its progress. While the assistant waits for your answer it says so, step titles are no longer cut short by a long status, and links to edited places always have a readable label.

  审阅 AI 的修改时，会列出它新增的一节，随节带来的空段落并入同一处；此前这一节可能不出现在卡片里。展开压缩标记，先看到你的原话和计划，再看到用你的语言写的摘要，不再出现内部段落编号。开始压缩时会滚到进度处。AI 等你回答时会明说，步骤标题不再被较长的状态挤短，修改位置的链接都有可读的名称。

- Popover close icons align with the title. Combobox clear and expand controls are easier to distinguish. Touch users can tap the corners of field actions and color swatches, and the current and no-color samples line up on mobile.

  浮层关闭图标与标题居中对齐，组合框的清除和展开按钮更容易区分。触屏上可以点按输入框操作按钮和色块的四角，手机选色面板中的当前颜色与无颜色示例左对齐。

- Plain text in the details of a chat tool now wraps, so a line can be read without scrolling sideways. JSON and other code keeps its lines. The copy button no longer covers the end of wrapped code.

  对话中工具详情里的普通文字会自动换行，不用左右滚动就能读完一行；JSON 等代码保持原行。复制按钮不再压住换行内容的行尾。

- The content-control menu lists short names, and its three display choices are one row, "Control display", that shows the current choice. Pick one and the menu closes. "Block rich-text" is now "Rich-text paragraph"; screen readers, dialogs and errors keep the full names. `QuireCommandList` rows accept `accessibleLabel`, `value` and `children`: options open beside the row on a wide layout and replace the list, with a way back, on a phone.

  内容控件菜单改用短名，三项显示设置收成一行“控件显示”，行尾写着当前选项，选中即生效并关闭菜单。“块级富文本”改叫“整段富文本”；读屏、对话框和出错提示仍用全称。`QuireCommandList` 的条目可用 `accessibleLabel`、`value` 和 `children`：下一级选项在宽屏从旁边弹出，在手机上原处换页并可返回。

- Outline menus, popovers and select lists faintly in dark themes so they stand out from dialogs of the same color. Switching the Classic editor to dark now applies the dark shadows as well.

  深色主题的菜单、气泡和选择列表带一圈浅边，叠在同色对话框上时也能看清范围；Classic 编辑器切换到深色时同步使用深色投影。

- Keep Vue and React drawers open when iPhone Mirroring sends an off-screen mouse press before a tap inside the drawer. Tapping the backdrop still closes dismissible drawers. Stabilize the mobile Font Hub layout when editing a tested source address.

  修复 iPhone 镜像在触摸前发送屏幕外鼠标事件，导致点按面板内控件时 Vue 和 React 抽屉意外关闭的问题。允许点击遮罩关闭的抽屉仍可正常关闭。修复移动端字体中心重新编辑已测试的字体源地址时面板高度跳动的问题。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Image previews keep the close button and controls in view on narrow screens, even when an image has a long title.

  图片预览在窄屏下会截短过长的标题，关闭按钮和图片操作仍完整可见。

- The format painter stays on after a click that changes no text, instead of being used up by a click on blank space; the next selection still gets the format. Trees no longer fade the text color of the selected row, so scrolling never shows two outline headings highlighted at once.

  点空白处或只移动光标时，格式刷不再被用掉，下一次选中文字仍会刷上格式。树形列表的选中文字不再做颜色渐变，滚动时大纲不会出现两项同时变蓝。

- Markdown's shortcut dialog now uses the same platform key labels as the toolbar. React shows commands for the installed comment and block menus, and matches the image progress, retry and preview controls in Vue. Images without reserved dimensions leave room for the error message and retry button.

  Markdown 快捷键面板和工具栏现在使用相同的平台按键名称。React 会按已启用的评论和块菜单显示相应快捷键，图片加载、重试和预览控件也与 Vue 一致。未指定宽高的图片在加载失败时会为提示和重试按钮留足空间。

- The Home, Insert, Page and View tabs of the Classic editor show their common tools in one row and keep the rest in a labelled "More" menu, in the same order in Vue and React. Contents, captions, bookmarks and notes share a References menu, page and section breaks share a Breaks menu, paper orientation and size share one panel, and invisible characters, hidden text, bookmarks and field shading share Show marks. Edit note and Return to reference are in the context menu, and Document properties is in the ☰ menu. Font scope, superscript, subscript, text background color and distributed alignment stand in the Home row beside a narrower font box. On a narrower window the less used tools move into "More" first and the others follow from right to left; the ribbon no longer scrolls sideways, and the `shell.ribbonOverflow` option is removed. Watermark, paragraph shading and the note commands have their own icons. Plugin buttons stay beside "More" by default or go straight into it with `collapse: "always"`; `addRibbonLayouts` sets the order of a tab, and its `collapseFirst` lists what leaves the row first. The Toolbar component gains `overflow="menu"` and `collapse: "first"`.

  Classic 编辑器的开始、插入、页面、视图四个页签把常用工具放在一行，其余收进带文字的“更多”菜单，Vue 与 React 次序一致。目录、题注、书签和注释合成“引用”，分页符和分节符合成“分页”，纸张方向和大小在同一个面板，不可见字符、隐藏文字、书签和域底纹合成“显示标记”。“编辑注释”“返回引用”在右键菜单，“文档属性”在 ☰ 菜单。“开始”平铺字体应用到、上标、下标、文字背景色和分散对齐，字体框改窄。窗口变窄时较少用的几项先收进“更多”，其余从右往左收，工具栏不再左右滚动，`shell.ribbonOverflow` 选项已删除。水印、段落底纹和注释命令有了各自的图标。插件按钮默认放在“更多”旁边，也可用 `collapse: "always"` 直接放进去；`addRibbonLayouts` 可设定页签次序，其中 `collapseFirst` 写明哪些先收。Toolbar 组件新增 `overflow="menu"` 和 `collapse: "first"`。

- Buttons at the bottom of phone panels widen to fit a long label instead of letting it overflow, and wrap to a second row when a row cannot hold them.

  手机面板底部的按钮文字较长时会按文字加宽，不再溢出；一行放不下时换到第二行。

- Fix overlapping touch targets in WebKit toolbars. Tapping the whiteboard brush picker now opens the brush list even when a line width control sits beside it.

  修复 WebKit 浏览器中工具栏触控区重叠的问题。在白板上点按笔刷选择器时会打开笔刷列表，不再误开相邻的线宽菜单。

- Bottom sheets on phones say what leaving does: Done when changes already apply, Cancel when nothing has been written yet. Apply now sits beside Cancel at the bottom of the sheet. Toolbar entries can declare `dismissal`, and custom panels place their own confirming buttons with `QuireToolbarSheetActions`. `externalCancel` on the React document grid panel is removed.

  手机底部面板的按钮说明离开后会怎样：改动点了就生效时显示“完成”，还没有写入时显示“取消”；“应用”与“取消”并排放在面板底部。工具栏条目可用 `dismissal` 声明，自定义面板用 `QuireToolbarSheetActions` 放置确认按钮。React 文档网格面板的 `externalCancel` 已移除。

- Keep the brush toolbar visible while writing and prevent quick pen strokes from selecting interface text. Preserve turns and pressure in batched pen input. Prevent native tap highlights from lingering after choosing a brush or dismissing a picker or menu.

  连续手写时笔刷栏保持可见，快速落笔不再误选白板界面文字。浏览器合并上报笔迹时保留转折和笔压。切换笔刷、关闭选择器或菜单后，避免原生触摸高亮残留。

## 0.4.0

### Patch Changes

- Align close icons with panel headings and the content edge in Vue and React. Dialogs, drawers, popovers and pickers keep a generous invisible hit area without adding padding around the icon.

  Vue 和 React 的弹窗、抽屉、浮层和选择面板统一将关闭图标与标题及内容边线对齐。图标去掉额外内边距，保留透明点击区。

- Vue and React attachments keep short version labels and extensions visible when space allows while preserving the full name for copying. Statistic can reserve space for a changing count with `reserveValue` so the unit stays in place as digits or separators appear.

  Vue 和 React 的附件在空间允许时保留短版本号和扩展名，复制时仍能得到完整文件名。Statistic 可通过 `reserveValue` 为动态计数预留宽度，减少位数变化或出现分组符时单位的移动。

- Show Cascader levels as aligned columns in one panel instead of separate floating cards. Columns keep a fixed width and height and scroll on their own, opening a saved value scrolls every column to its path, and search results use the whole panel. The panel moves as a whole near screen edges. Below 768px it shows one level at a time with a return button.

  级联选择的各级改为同一面板里并排的列，不再是逐级浮动卡片。列宽和高度固定，各列单独滚动；打开已有值时每一列都会滚动到选中路径，搜索结果占满整个面板。靠近屏幕边缘时面板整体移动。视口宽度低于 768px 时一次显示一级，并提供返回按钮。

- Chat Message List now shows a circular down arrow at the bottom center when newer content is below the viewport. The button keeps its localized name and returns keyboard focus to the conversation after jumping.

  聊天消息列表下方还有内容时，底部中央会显示圆形向下箭头按钮。按钮保留本地化的“回到最新”提示，点击后恢复自动跟随，键盘焦点回到消息列表。

- Sent chat messages now show images and files above the text. The new `wrap` layout in Vue and React shows a single image at its original aspect ratio and wraps multiple attachments in selection order. Draft attachments stay in a single row.

  聊天消息发出后，图片和文件显示在正文上方。Vue 和 React 附件组件新增 `wrap` 布局，单图按原比例完整展示，多个附件按选择顺序自动换行。草稿附件仍保留在一行。

- Checkbox now scales its square and centered marks across all five sizes, keeping the default at 16px. TreeView and TreeSelect use the same 14px small mark. Checking, clearing and partially selecting transition smoothly and respect reduced motion.

  Checkbox 的方框、对号和半选横线随五档尺寸同步缩放，默认边长仍为 16px。TreeView 和 TreeSelect 复用 14px 小号方框，标记保持居中。选中、取消和半选之间平滑过渡，开启减少动态效果时立即切换。

- Checkbox validation now highlights the explanation or label while keeping the checkbox border consistent with its selection state. A group shows validation feedback on its heading once.

  复选框校验失败时突出说明或标签，方框边线与勾选状态保持一致。复选组在标题上统一提示错误。

- Vue and React form controls now use a thin outline on the page surface. Placeholders are easier to distinguish from disabled text. AI provider settings keep the default segmented control on a plain background, show the selected model beside the advanced settings title and stack fields when space is limited.

  Vue 和 React 的表单控件采用页面底色和细边框，占位提示与禁用文字更容易区分。AI 服务商设置去掉了多余的灰底，保留分段控件的默认外观。已选模型名与“自定义设置”同排显示，窄屏下高级字段自动换行。

- The framed Collapsible header now follows the inside of the border and meets the divider flush when expanded, including on hover and keyboard focus. Plain headers retain their rounded corners.

  带边框的 Collapsible 标题底色贴合外框内沿，展开后悬停和键盘聚焦时下沿与内容分隔线齐平。无边框标题保留圆角。

- Show the Combobox clear button on hover, focus or list expansion with a quieter icon. Keep it visible on touch devices and keep the dropdown arrow in place.

  Combobox 的清除按钮使用更浅的图标色，悬停、聚焦或展开列表时显示。触屏设备保留可直接点按的入口，下拉箭头位置保持不变。

- Vue and React command palette dialogs now use the full content width and let the results scroll between the search field and footer. Vue triggers also open the dialog when the host omits the `open` prop. Update the shared styles with the components.

  Vue 和 React 的命令面板弹窗现在用满内容区宽度，搜索结果在输入框与页脚之间滚动。Vue 未传入 `open` 时也可通过触发器打开弹窗。升级组件时请同步更新共享样式。

- Vue and React buttons now support rich content such as thumbnails and multi-line summaries with native keyboard activation and visible focus. Editor controls use shared sizing, theme and label styles. Narrow screens keep document settings and chat actions within reach, and dialogs inherit the active editor’s appearance.

  Vue 和 React 按钮现在可以直接承载缩略图和多行摘要，保留键盘操作和可见焦点。编辑器控件统一使用共享的尺寸、主题和标签样式。窄屏下文档设置和对话操作更容易触达，弹窗跟随当前编辑器的外观。

- Align mobile field and joined button heights while keeping room for touch. Compact tags, badges and avatars, align notification markers with visible corners and soften neutral outlines and dividers in Vue and React.

  Vue 和 React 同步收紧移动端表单与拼接按钮的可见高度，保留点按空间。缩小标签、徽标和头像，角标贴合可见边角，减淡默认外框与分隔线。

- Keep popovers inside narrow viewports and make the entire close button tappable when a panel has a short title.

  窄屏浮层在屏幕两侧保留间距。面板标题只有一行时，关闭按钮的下沿也能点按。

- Vue and React now keep a single Cancel action in the header of bottom action lists, give desktop pickers room to compare options, and keep long dialog actions together. Shared styles simplify panel edges, enlarge common touch targets and improve number entry, date selection and table size previews. Color palettes and channel fields wrap to fit narrow containers. Refresh the generated styles when upgrading.

  Vue 和 React 的底部操作列表在标题栏保留一个取消入口，桌面选择器为并排比较留出空间，长文案弹窗的两个操作保持同排。共享样式精简面板边线，扩大常用触控区域，改善数字输入、日期选择和插表范围预览。色板与通道输入会随容器宽度换行。升级时请同步更新生成的样式。

- ControlGroup keeps the full edge of a filled button visible and clickable while the adjacent field is hovered or focused. Fields and outline buttons still share a single border.

  ControlGroup 中，悬停或聚焦相邻输入框时，填充按钮的边缘保持完整且可点击。输入框与描边按钮仍共用一条边线。

- Cursors now match what each part does. Text fields, comboboxes, tag fields and typed date and time fields show the text cursor over their whole frame, and pressing the padding or a leading mark places the caret. Unavailable menu items, commands, sources and steps show the not-allowed cursor, and color sliders and floating panel headers show a grabbing hand while dragged. A disabled calendar now greys out its days and no longer reacts to hover.

  光标与每个部位的用途一致：文本框、组合框、标签输入和可键入的日期时间框在整个外框内显示文字光标，按下留白或前置图标也会定位到输入处；不可用的菜单项、命令、来源和步骤显示禁止光标；颜色滑块和浮动面板标题栏拖动时显示抓手。整体禁用的日历会把日期置灰，悬停不再有反应。

- Marked text uses the darker yellow in dark QuireKit themes without the page also setting the CSS `color-scheme` property.

  深色主题里的高亮文字现在使用较深的黄色底，不再要求页面另外设置 CSS `color-scheme`。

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

- Vue and React ActionSheet now span the viewport on desktop and mobile and use the theme text color for actions. Standalone menu and picker triggers and command retries have visible outlines. Custom table insertion uses a primary submit button. Standard Drawer sizes and the Button default stay unchanged.

  Vue 和 React 的 ActionSheet 在桌面与移动端都铺满视口宽度，操作文字跟随主题。独立菜单、选择器的默认入口及命令重试按钮增加描边，自定义表格插入使用主色提交按钮。普通 Drawer 尺寸和 Button 默认外观保持不变。

- Editable places a compact edit icon next to the displayed text and makes room for Save and Cancel only during editing. Vue now preserves the draft when focus moves to a custom action, matching React.

  行内编辑的图标紧跟文字，进入编辑后才为保存和取消按钮留出空间。Vue 在焦点移至自定义操作时保留草稿，与 React 一致。

- Vue and React now support icon-sized actions with `QuireIconButton inline` and `QuireClipboard mode="inline"`. Text clipboards default to an adjacent copy icon. Keycaps align with surrounding text, short textareas respect their row count, and switches use an inset thumb on a filled track.

  Vue 和 React 新增 `QuireIconButton inline` 和 `QuireClipboard mode="inline"`，行内操作只占图标本身的尺寸。文本复制默认使用紧邻内容的图标。键帽与相邻文字垂直对齐，短文本框按指定行数留出空间，开关改用实底轨道和内缩滑块。

- Use a softer text color for Listbox group headings and counts so the options stand out.

  调浅 Listbox 分组名称和数量的文字颜色，让可选项更加突出。

- Vue and React comment drafts distinguish pending, failed and empty mention searches and prevent stale selections. Chat composers now hint at the current Enter action. Long titles and actions wrap in narrow dialogs and sheets, mixed action groups align their labels, and React buttons preserve the trigger attributes needed to return focus.

  Vue 和 React 评论草稿区分成员查询中的等待、失败和无匹配状态，防止误选旧结果。聊天输入框根据当前操作提示软键盘。窄屏弹窗与操作面板支持长标题和按钮换行，同组操作的文字对齐。React 按钮保留触发器标记，关闭弹窗后焦点能回到原处。

- Vue and React menus track the pointer across rows and preserve diagonal travel into submenus. Popups fade in when motion is enabled and use themed scrollbars outside the application root. Outlined toolbars have a clearer edge. Panel close actions, field arrows and shortcut labels align consistently. Color controls share a compact layout, and custom table dimensions open underneath a grid with uniform selection borders.

  Vue 和 React 菜单高亮跟随指针切换，斜向进入子菜单时保留当前分支。弹层在允许动效时淡入，挂载到应用外也沿用主题滚动条。描边工具栏边界更清晰，面板关闭图标和下拉箭头对齐内容边缘，组合快捷键分隔显示。选色控件排列更紧凑，表格网格选框等粗，自定义行列在网格下方展开。

- On phones, mind maps, flowcharts, whiteboards, data views and text diagrams open in full-screen workspaces with persistent save controls. The spreadsheet function library and column options open from the bottom and let you return without losing the current search or selection. Narrow editors keep more room for the document, slide or drawing. This update also improves color-picker focus, custom table sizes, keyboard navigation for custom slide shows and English drawing controls.

  手机上的思维导图、流程图、白板、多维表格和文本绘图改为全屏编辑，保存或应用按钮保持可见。表格函数库和列选项从底部打开，返回时保留搜索内容或原选区。窄屏下为正文、幻灯片和画布留出更多空间，同时改进选色后回焦、自定义插表、放映列表键盘操作和英文绘图控件。

- Separate desktop pagination buttons by 4px and highlight the current page in the theme accent so it stays distinct from a hovered neighbor. Arrows and numbers wrap together on narrow screens without shrinking tap targets.

  桌面端分页按钮默认间隔 4px，当前页使用主题强调色，与相邻页的悬停状态区分。窄屏下翻页箭头与页码一起换行，保留原有点击区域。

- Open color pickers in a single bottom drawer on phones. The precision editor keeps a labeled path back to the palette. Panels with a title use a left chevron with an accessible name, and dialogs can place navigation before the title.

  手机选色从底部打开，快捷色板与精确选色共用一个面板。精确选色保留“返回快捷颜色”文字。有标题的面板用左折角图标返回并保留辅助名称，弹窗支持在标题前放置导航按钮。

- The Paper size panel keeps its custom size fields in view when the window is short: only the list of papers scrolls. Each paper preview now shows its true proportions. `EditorUIPaperPanel` items carry `width` and `height` instead of a `previewClass`.

  窗口较矮时，“纸张大小”面板下方的自定义尺寸始终可见，只有纸张列表自己滚动。每种纸张的小图按真实比例显示。`EditorUIPaperPanel` 的选项改为提供 `width` 和 `height`，不再需要 `previewClass`。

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

- RadioGroup now uses a larger selected dot with a consistent gap inside the ring. The outer size and tap target stay the same.

  单选框放大选中圆点，各档尺寸的内圈留白保持一致，外径和点击范围不变。

- Rating stars now default to golden yellow. Set the `color` prop to a CSS color or variable to customize filled stars and hover previews in Vue and React. Disabled ratings stay neutral.

  Vue 和 React 的 Rating 评分星标默认改为金黄色。可通过 `color` 传入 CSS 颜色或变量，自定义已选星标与悬停预览的颜色。禁用状态保留灰色。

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

- Editor UI now exposes framework-independent workspace and formatting helpers alongside shared Vue controls. Editors show the accepted document name after renaming. Classic keeps focus when you click a toolbar field again immediately after a command, and the presentation editor shows numeric font sizes in English. Inline color menus let you return to the palette and switch formats without losing the selected text in OFD.

  Editor UI 提供独立于框架的工作区与格式工具以及共享 Vue 控件。重命名后，标题显示编辑器实际接受的名称。Classic 执行命令后立即再次点击工具栏输入框时，焦点会留在该输入框。演示文稿编辑器的英文界面使用数字字号。内嵌颜色菜单支持返回快捷色板，OFD 中切换颜色格式时会保留文字选区。

- Shared control layouts, color menus and editor notices now use the same styles in the UnoCSS preset and the precompiled QuireKit stylesheet. Update the preset or precompiled CSS alongside the editor packages and keep importing each editor’s existing stylesheet.

  控件布局、颜色菜单和编辑器提示现在通过 UnoCSS 预设与预编译样式表提供同一份样式。升级编辑器包时请同步更新预设或预编译 CSS，并继续引入各编辑器原有的样式表。

- Short, full-height chat lists reserve room beside messages for the jump-to-latest button, keeping links and citations clickable. Docked assistants preserve reading space on short screens and can start the prompt at one row.

  高度受限的聊天列表会在消息旁为“回到最新”按钮留出空间，避免挡住链接和引用。侧栏助手在小屏幕上保留消息阅读空间，提问框可以从一行开始随内容增高。

- Remove the extra outline from floating toolbars and give segmented controls a softly raised selection that stays distinct from hover in dark themes across Vue and React.

  Vue 和 React 的悬浮工具栏去掉多余的外圈描边，分段控件的选中块增加轻微投影，深色主题下选中与悬停状态更易区分。

- Unchecked switches use a softer neutral track at rest and on hover. The stronger contrast remains available when the system requests it.

  开关关闭时的背景与悬停底色更柔和。系统开启增强对比度时保留原有的高对比配色。

- Split buttons highlight only the half under the pointer. The other half used to light up as well.

  分体按钮悬停时只有指针所在的那一半变色，另一半不再跟着变。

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

- On narrow screens and touch devices, time and date-time range fields now grow with their wrapped values and controls, keeping subsequent actions clear of the input.

  在窄屏和触摸设备上，时间范围和日期时间范围输入框随内容换行自动增高，避免起止值或操作按钮盖住下方内容。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- AI settings are rebuilt around providers. A settings dialog lists each provider on one line with its mark and status; a provider is added by picking it from a list with logos, signing in where the provider allows it or pasting a key, and its address, protocol and models sit under collapsed custom settings. A QuireKit AI Host is added the same way. Each provider saves on its own and the application reconnects once when the dialog closes. Provider plugins can carry a `logo`, and `QuireSelect` gains a `leading` slot for an icon before the value. The model menu becomes two levels: it shows the model and thinking level, and opens a searchable model list or the levels in place.

  AI 设置改为按服务商组织：设置弹窗里每个服务商一行，显示标志和状态；添加时从带标志的列表选择服务商，可登录的直接登录，否则填写密钥，接口地址、类型和模型收在“自定义设置”里；QuireKit AI Host 也用同样方式添加。每个服务商单独保存，关闭弹窗时才重新连接一次。服务商插件可以带 `logo`，`QuireSelect` 新增 `leading` 插槽，用来在值前显示图标。模型菜单改为两级：第一级显示模型和思考强度，点开后在原位置显示可搜索的模型列表或思考档位。

- Dialogs now keep a fixed size by default, so switching tabs, revealing sections or loading results no longer makes them grow; extra content scrolls inside the body. `size` offers four fixed presets (`mini` 360 × 240, `small` 480 × 360, `medium` 640 × 480 as the default, `large` 880 × 640) plus `auto`. `width` and `height` override one dimension, and `height="auto"` keeps a preset's width while the height follows the content, which suits confirmations and short forms. The editors' dialogs were reviewed and given the size that fits their content.

  对话框默认固定大小：切换选项卡、展开区块或加载结果时不再变高，多出的内容在正文内滚动。`size` 提供四档固定尺寸（`mini` 360 × 240、`small` 480 × 360、默认 `medium` 640 × 480、`large` 880 × 640）和 `auto`；`width`、`height` 可单独覆盖一维，`height="auto"` 保留预设宽度、高度随内容，适合确认和短表单。各编辑器的对话框已逐个调整到合适的尺寸。

- Dialogs gain a `max` size that fills the viewport and leaves a 32px margin on every side. Mind maps, whiteboards, flowcharts, data views and text diagrams opened from a document now use it, so their editors take the whole dialog.

  对话框新增 `max` 尺寸：占满视口，四周各留 32px。从文档中打开的思维导图、白板、流程图、多维表格和文本图表改用它，编辑区占满整个弹窗。

- Inline editable text keeps its place when it turns into an input: the preview and the input share one line box.

  行内可编辑文本切换为输入框时不再上下跳动：预览与输入框使用相同的行高。

- A Splitter with `bordered` set to false also drops its page fill, on the root and its panels, so an application shell keeps its own surfaces. Bordered splitters look as before.

  `bordered` 设为 false 的 Splitter 同时去掉根与面板的底色，应用外壳保留自己的外观；带外框的 Splitter 外观不变。

- A pressed toolbar split button now shows its pressed background across the whole button, arrow included.

  工具栏拆分按钮按下时，整个按钮（含下拉箭头）都显示按下背景。

- Keep a candidate's name whole in the composer's candidate list; its description takes the remaining width and truncates.

  输入框候选列表里的候选名称保持完整，说明文字占用剩余宽度并截断。

- Fix recipe rules that never applied because an element class inside an arbitrary variant lost its double underscore: toolbars with a units-per-row limit now wrap at that width, groups in a toolbar's overflow sheet stretch to the sheet, and cells of selectable table rows are centred vertically.

  修复几条从未生效的配方规则（方括号写法里元素类名的双下划线被当成空格）：设置每行单位数的工具栏按该宽度换行，工具栏溢出面板里的分组撑满面板，可选择的表格行里单元格垂直居中。

## 0.1.0

### Patch Changes

- The block drag handle's appearance now ships with the UnoCSS preset instead of a component stylesheet, so its type mark and grip sit on the chip's centre line in every host. Hosts that consume the built `@quirekit/ui` package no longer render the marks three pixels high with a default outline button.

  块拖动手柄的外观改由 UnoCSS 预设提供，不再依赖组件自带的样式表，类型图标与拖动点在所有宿主中都位于手柄的中线上。使用 `@quirekit/ui` 构建产物的宿主不再出现图标偏高三像素、按钮带默认描边的问题。

- Refresh the document chat workspace in Classic and Markdown editors. Suggested tasks lead into an editable draft, and queued requests share the composer with model controls. Change reviews distinguish old and new text and let readers inspect accompanying formatting. Desktop text bubbles keep their copy action alongside the message, and the jump-to-latest button appears only when there is content below.

  更新 Classic 和 Markdown 编辑器的文档对话面板。任务建议可直接填入草稿，待发送请求和模型控件共用输入区。审阅卡区分修改前后的文字，附带的格式明细可展开查看。桌面端文字气泡的复制操作移到消息旁，只有下方还有内容时才显示回到最新按钮。

- Hide the horizontal scrollbar beneath image preview thumbnails while keeping the strip scrollable.

  图片预览的缩略图栏隐藏横向滚动条，仍可左右滚动浏览。

- `QuireMenuGroup` titles accept `leading` and `trailing` slots, so a group can show its own mark before the title and a short status such as "Signed in" after it. The title truncates before the status does, and keyboard navigation and the accessible name still use `label` only.

  `QuireMenuGroup` 的分组标题新增 `leading` 和 `trailing` 插槽，可以在标题前放这一组的标记、在标题后放“已登录”这类简短状态。标题过长时先省略标题，状态完整显示；键盘导航和可访问名称仍只用 `label`。

- Icon preset galleries now give every tile a subtle resting background, so the presets read as targets before the pointer reaches them. The list gallery's "Remove list formatting" action uses the soft button style instead of looking like plain text.

  图标式预设图库的每个格子默认带浅色底，不再只在悬停时出现。列表图库底部的“移除列表格式”改用浅色按钮样式，不再像一段普通文字。

- Center toasts created with the `top` and `bottom` placements. Their viewport was pinned to the start edge instead of the middle of the window.

  `top` 和 `bottom` 位置的 Toast 现在水平居中。此前它们的视口贴在起始一侧，没有居中。

- Add `QuireEditBar`, a mobile edit bar whose panels take the keyboard's place, drawn with the same Toolbar controls as the desktop toolbar at a compact touch size; panel controls flow across groups and fill every full line.

  新增移动端编辑栏 `QuireEditBar`，点开的面板占用键盘的位置；面板沿用桌面工具栏的控件外观，按桌面比例放大到 40px，控件跨分组连续排布并排满每行。

- Add a Markdown icon and redraw the mind map icon as a root with branching topics; Splitter can drop its frame and radius with `bordered: false` when it lays out an application shell.

  新增 Markdown 图标，思维导图图标改为根节点向外分支的样式；分栏组件可用 `bordered: false` 去掉外框与圆角，用来铺满应用外壳。

- The task panel and the action directory get their layout from the style preset instead of component stylesheets, so hosts that use the built package lay them out correctly; a test keeps components under `@quirekit/ui/vue` free of `<style>` blocks.

  任务面板与操作目录的布局改由样式预设提供，不再写在组件样式里，使用构建产物的宿主也能正确排版；新增测试，保证 `@quirekit/ui/vue` 下的组件不带 `<style>` 块。

- Toolbar hover and press backgrounds now apply only to devices with a hovering pointer, so a tapped button on a phone no longer keeps a grey background; toolbar buttons also drop the system tap highlight, text selection and double-tap zoom.

  工具栏的悬停与按下底色只在有鼠标悬停的设备上生效，手机上点过的按钮不再残留灰底；工具栏按钮同时去掉系统点按高亮、文字选择与双击缩放。

## 0.0.3

### Patch Changes

- Make Prose and Typography element defaults cheap to match in Safari and other system WebKit hosts. Their scoped selectors now start with a plain tag or `data-qk-prose` role, and the rules live in a `qk-elements` layer nested inside `qk-recipes`, so every recipe and utility still overrides them. A full-page style recalculation on a 2,000-element page drops from about 600 ms to 60 ms; scope roots, limits and computed styles are unchanged.

  降低 Prose 与 Typography 元素默认样式在 Safari 等系统 WebKit 环境中的匹配开销。作用域内的选择器改为直接以标签或 `data-qk-prose` 角色开头，规则放入 `qk-recipes` 内的 `qk-elements` 子层，组件配方和工具类仍可覆盖。约 2000 个元素的页面整页样式重算由约 600ms 降到 60ms；作用域的起止范围与计算样式不变。

## 0.0.2

### Patch Changes

- Comment card buttons explain themselves with tooltips, and `QuireCommentAction` provides the same button for host actions.

  评论卡片上的按钮现在用 Tooltip 说明用途，`QuireCommentAction` 为应用自己的按钮提供相同的样式和提示。

- Coordinate rounded Segmented tracks with the selection radius and track inset, so custom themes with large group radii retain a consistent nested contour. Keep the optional square shape.

  圆角 Segmented 的外轨道半径与选中块、轨道内缩距离配对，使分组圆角较大的自定义主题仍保持协调的嵌套轮廓，保留可选直角外形。

- MD Editor adds keyboard shortcuts for inline formats, headings, lists and the code block, shows each shortcut in the toolbar tooltips, and opens a shortcut reference with Mod-/ or the toolbar's keyboard button. Toolbar entries and Tooltip content accept a `shortcut` to display.

  MD 编辑器为行内格式、标题、列表和代码块加上快捷键，工具栏提示显示对应按键，按 Mod-/ 或点工具栏的键盘按钮可打开快捷键一览。工具栏条目与 Tooltip 内容新增 `shortcut` 用于显示按键。

- Add a pill shape to Segmented that gives the track, selection indicator and hover surfaces complete semicircular ends. Keep the existing rounded-rectangle default and optional square appearance.

  新增 Segmented 胶囊外形，使轨道、选中块与悬浮区域的两端均呈完整半圆，保留现有圆角矩形默认值与可选直角外观。

- Add a plain Accordion variant that groups items with spacing instead of an outer frame and separators, while preserving keyboard navigation and the existing outlined default.

  新增 Accordion 无框外观，以间距代替外框和条目分隔线，保留键盘导航与现有默认描边外观。保留共享的键盘焦点反馈。

- The precompiled `quirekit.css` now includes the layout utilities used by MD Editor, so hosts without UnoCSS get correct dialogs and no longer see the browser's native file control when inserting an image.

  预编译的 `quirekit.css` 现在包含 MD Editor 用到的布局工具类，未接入 UnoCSS 的应用对话框布局正确，插入图片时也不再出现浏览器原生的文件选择控件。

- `==highlight==` defaults to highlighter yellow in every theme, softened in the dark scheme, instead of a tint of the theme's primary color; `--qk-prose-mark-background` still overrides it.

  `==高亮==` 默认改为荧光黄，不再取主题主色的浅色，深色方案自动降低浓度；仍可通过 `--qk-prose-mark-background` 覆盖。

- Key the scoped Prose and typography rules to their tags and roles, so browsers skip them for unrelated elements and scrolling long Markdown documents drops fewer frames. Rendering and specificity stay the same.

  把 Prose 与排版的 `@scope` 规则按标签和角色归类，浏览器不再对无关元素逐条匹配，长 Markdown 文档滚动时掉帧更少；显示效果和选择器优先级不变。

- Select items accept a `shortcut` shown beside the label, and MD Editor's text style menu lists the heading shortcuts.

  Select 选项新增 `shortcut`，显示在名称旁；MD 编辑器的文字样式菜单列出各级标题的快捷键。

- Add an opt-in square shape to Segmented so its track, selection indicator and hover surfaces share straight corners, while preserving the themed rounded default and existing interaction behavior.

  新增 Segmented 可选直角外形，使轨道、选中块与悬浮区域统一使用直角，保留现有主题圆角默认值和交互行为。

- The caret at the start of a table cell in the document view now stays inside that cell instead of drawing a full-height line on the border with the previous cell, including while composing. Highlight blocks now use the full width: the icon sits at the start of the first row and later rows and paragraphs begin at the block's left edge, and an empty highlight block keeps one row of height.

  文档视图中表格单元格开头的光标不再画成上一格边框上的整行竖线，组字时也一样，光标停在本单元格内。高亮块改为全宽排版：图标只占第一行开头，后续行与段落从块的左边缘开始；空高亮块保留一行高度。

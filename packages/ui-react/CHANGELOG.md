# @quirekit/ui-react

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

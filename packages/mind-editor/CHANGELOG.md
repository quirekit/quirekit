# @quirekit/mind-editor

## 0.5.4

### Patch Changes

- Mind map labels can be coloured. Click the dot on a label to choose red, orange, yellow, green, blue or purple, or any other colour with the colour picker; every topic with the same label changes together, and the default stays grey. Label text turns dark on light colours. Maps with coloured labels are saved as document version 10, which earlier releases cannot open. TagsInput gains an `itemStart` slot (`renderItemStart` in React) for content before the tag text.

  思维导图的标签可以设置颜色。点标签上的圆点，选红、橙、黄、绿、蓝、紫，或用取色器选任意颜色，全图相同的标签一起变色，默认仍是灰色。选浅色时标签文字自动变深。设过标签颜色的导图保存为文档版本 10，旧版本无法打开。TagsInput 新增 `itemStart` 插槽（React 为 `renderItemStart`），用来在标签文字前放内容。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Double-click a topic to place the caret, or press Escape to cancel a rename or a newly created topic without losing redo history. Chinese slash-key input folds a selected branch and stays literal while editing. The selection toolbar avoids nearby titles and the two quick-add buttons have distinct styles.

  双击主题可在点击处输入，按 Esc 可取消改名或刚创建的主题，并保留原有重做记录。选中分支时，中文输入法下的斜杠键也能折叠分支，编辑文字时仍可输入标点。选区工具栏会避开附近的标题，新增子主题和同级主题的按钮也有了不同的样式。

- Whiteboard notes, linked text and page or selection exports now use editable QMind files by default for mind maps. The web mind map editor opens and saves the same .qmind files as the native editor. Older JSON copies still work for comparisons. Choose XMind explicitly to export an exchange copy.

  白板笔记、全板关联文字、整页和选区导出思维导图时默认使用 QMind。网页导图编辑器可以打开并保存与原生编辑器互通的 .qmind 文件。旧版 JSON 副本仍能对照更新，选择 XMind 后才会导出交换副本。

## 0.5.0

### Patch Changes

- React block documents can edit embedded diagrams and data views, work with a document assistant, and use the formatting controls on phones. Both frameworks share the underlying diagram actions, record operations and selection rules.

  React 块文档支持直接编辑内嵌图形与多维表格、使用文档助手和手机排版工具。两端共用图形命令、记录操作与选区规则。

- Classic now uses the same default extensions in Vue and React, including links. An instance can replace a built-in extension by name. Markdown applies the same defaults and plugin order in both hosts. Block, flowchart and mind map integrations can use the same session factories as the built-in editors. Existing imports continue to work.

  Vue 和 React 的 Classic 现在使用同一套默认扩展，包含链接。每个实例都可以按名称替换内置扩展。Markdown 在两端采用相同的默认值和插件顺序。接入块编辑器、流程图和思维导图时，可以直接复用成品编辑器的创建函数。原有导入路径继续可用。

- Keep diagram drafts editable after a save conflict in Vue and React. Mind maps restore the selected topics or annotation, including multiple visible topics through the optional selectTopics method. Both adapters use the same preview upload and revision checks for mind maps, flowcharts and whiteboards.

  Vue 和 React 嵌入式图形保存发生冲突时，草稿仍可继续编辑。思维导图会恢复选中的主题或标注，宿主也可通过可选的 selectTopics 方法同时选中多个可见主题。两套框架在思维导图、流程图和白板上共用预览上传和版本校验。

- Register toolbar plugins with the same command contract in Vue and React mind maps, flowcharts and whiteboards. Embedded diagrams can keep their commands when the title is hidden, and whiteboard file actions follow one layout policy on desktop and phones.

  思维导图、流程图和白板在 Vue 与 React 中使用同一套工具栏插件接口。嵌入图形时隐藏标题仍可使用工具，白板的文件操作在桌面和手机共用布局规则。

- Open links and topic notes from the same mind map marks in Vue and React. Revisit a topic field without losing other edits, retry rejected image uploads, and restore the panel that owns a recovered draft.

  Vue 和 React 思维导图可通过相同的图标打开链接和主题备注。切换字段时保留其他编辑，图片被拒绝后可重新选择，恢复草稿时打开对应的内容或标注面板。

- Add find and replace to the mind map editor. Ctrl/⌘+F opens a floating bar over the canvas that searches topic text by default, with checkboxes for labels, notes, links, relationship text and summary or boundary titles, match case, whole word and the selected branch. Enter and Shift+Enter step through matches, which open folded branches only while the bar is open and never mark the map changed; replace all is one undo step and reports skipped values. The outline search uses the same matching, and the shared search panel accepts extra product options.

  为思维导图编辑器加入查找替换。Ctrl/⌘+F 在画布右上角打开浮动查找栏，默认只查主题文字，可勾选标签、备注、链接、关联线文字和概要与外框标题，支持区分大小写、全字匹配和仅在选中分支。Enter 与 Shift+Enter 在匹配间跳转，折叠分支只在查找栏打开期间临时展开，不会把导图标为已修改；全部替换是一步撤销，并说明跳过的内容。大纲搜索使用同一套匹配规则，公共查找面板支持产品自带的额外选项。

- Mind map templates now share search, category filters, lazy previews and a separate confirmation view. Both editors import single canvases directly, let you choose from multi-canvas files, and show conversion details without blocking undo. On small screens the preview leaves room for the replacement warning and action.

  思维导图模板共用搜索、分类筛选、按需预览和确认视图。两个编辑器都会直接导入单画布，多画布文件由用户选择，并可查看转换详情和撤销。小屏预览会为替换提示和确认按钮留出空间。

- Keep focus in Find after opening it from the overflow menu, clear stale matches when switching maps and use the same search field order in Vue and React.

  从更多菜单打开查找时保留输入焦点，切换思维导图时清空旧匹配，Vue 和 React 共用查找范围的字段顺序。

- Reach topic formatting even on short screens. The Style command now dismisses More, all theme and property fields scroll together, and marker tools focus the current choice. Both editors share localized color, read-only, and multi-topic feedback.

  思维导图的样式入口会收起“更多”，主题与属性一起滚动，矮屏上也能操作下方控件。标记面板打开时定位到当前选择，两端统一颜色、只读及多选提示。

- Mind map menus open from the bottom on narrow screens. Toolbars in both frameworks now account for fractional button widths when reserving space for more actions.

  思维导图菜单在窄屏下从底部弹出。两端工具栏在预留更多操作的位置时，都计入按钮宽度的小数部分。

- Mind map outlines now support the same inline renaming, keyboard commands, context actions and paged search across Vue and React. The floating selection toolbar no longer covers the first row on phones. Minimap drag and keyboard navigation share one viewport calculation.

  Vue 与 React 思维导图大纲现已统一行内改名、键盘命令、右键操作及搜索结果分页。手机端的浮动工具栏不再遮住大纲首行，缩略图拖动与键盘操作也共用同一套视口计算。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- Use the same file detection for Word imports in Vue and React, including legacy DOC files with a DOCX extension when a conversion worker is supplied. React workspaces gain shared toolbar commands and plugin contributions, a Classic outline and document status, and additional spreadsheet, presentation, PDF, OFD, Markdown and diagram controls.

  Vue 和 React 共用 Word 文件识别逻辑，接入转换 Worker 后也能打开误用 DOCX 后缀的旧版 DOC。React 工作区支持共享工具栏命令和插件扩展，补充了 Classic 大纲与文档状态，以及表格、演示、PDF、OFD、Markdown 和图形编辑工具。

## 0.4.0

### Patch Changes

- Vue and React buttons now support rich content such as thumbnails and multi-line summaries with native keyboard activation and visible focus. Editor controls use shared sizing, theme and label styles. Narrow screens keep document settings and chat actions within reach, and dialogs inherit the active editor’s appearance.

  Vue 和 React 按钮现在可以直接承载缩略图和多行摘要，保留键盘操作和可见焦点。编辑器控件统一使用共享的尺寸、主题和标签样式。窄屏下文档设置和对话操作更容易触达，弹窗跟随当前编辑器的外观。

- Find import and export under File across editors. Format icons, extensions and scope notes make it easier to choose the right output. Narrow workspaces can navigate one menu at a time. Block asks before replacing content, Sheets also exposes data import and print settings under File, and slide tabs no longer cover file actions. Markdown keeps the search when returning to the mobile Insert menu. Common editing and embedded workspace controls use consistent icons.

  各编辑器统一从“文件”进入导入和导出。格式图标、扩展名和范围说明帮助区分输出内容，窄屏可逐层选择和返回。Block 在替换正文前确认，表格可从文件菜单导入数据和打开打印设置，演示文稿的任务页签不再遮挡文件入口。Markdown 手机端返回“插入”菜单时保留搜索词。常用编辑操作与嵌入工作区同步对齐图标。

- Floating selection toolbars now have a thin theme border, keeping them visible against light pages. Shared controls handle paging, copy feedback, keyboard navigation, color swatches and empty states across editors. Flowchart properties stay open for consecutive edits, and diagram galleries support keyboard selection and preview.

  选区浮动工具栏增加随主题变化的细边框，在浅色纸面上也能看清边界。各编辑器统一使用公共分页、复制反馈、键盘导航、色板和空状态控件。流程图属性面板支持连续修改，流程图与思维导图模板库支持键盘选择和预览。

- Editor toolbars, context menus and embedded workspaces now use consistent names and icons for common actions. Touch menus keep file details and explain unavailable actions. Markdown supports arrow-key navigation through the style selector, Classic keeps the return action available in narrow review previews, and cutting selected OFD text removes the selection and supports undo.

  编辑器的工具栏、右键菜单和嵌入工作区统一了常用操作的名称与图标。触控菜单保留文件信息并说明不可用原因。Markdown 可用方向键在文字样式与相邻按钮间移动，Classic 窄屏只读预览可直接返回审阅，OFD 剪切正文选区后会移除原文并支持撤销。

- Editor workspaces use thin borders on persistent toolbars and theme their native scrollbars. Panel close icons line up with the content edge. Classic uses a narrower style field and tighter outline spacing. Block menus align search, shortcuts and commands, keep the full palette visible and place the color confirmation beside Back.

  编辑器的常驻工具栏使用细边框，原生滚动条跟随主题，侧栏关闭图标与内容边缘对齐。Classic 收窄段落样式框并缩小大纲标题间距。块菜单对齐搜索、快捷操作和命令图标，色板完整展开，精确选色的确认操作移到返回按钮同一行。

- Editor panels now share bookmark lists, link actions, expandable sections and form controls. Spreadsheet formatting uses the common color picker, and OFD measurements support decimal entry. Vue and React tree items expose a single accessible name for each node.

  编辑器面板统一复用书签列表、链接操作、折叠区和表单控件。表格条件格式使用通用取色器，OFD 尺寸字段支持小数输入。Vue 和 React 的树节点都只向读屏软件提供一次节点名称。

- Mind maps open and redraw about four times faster when topics hold long text: line breaks are now found with a few measurements instead of one per character, with identical results. `acceptDocument` shows a version saved by someone else in place, keeping the viewport and selection, instead of reopening the editor.

  主题文字较长的思维导图，打开和重绘快约四倍：换行只需少量测量，不再逐字测量，换行结果不变。新增 `acceptDocument`，原地显示别人保存的版本，保留视野与选中，不必重新打开编辑器。

- A read-only mind map can be moved with the mouse: dragging anywhere on the canvas, topics included, pans the view and shows the hand cursor, so maps opened without edit permission are navigable without a trackpad. The marquee switch is unavailable while the map is read-only.

  只读的思维导图可以用鼠标拖动：在画布任意位置（包括主题上）拖动都会平移画布并显示手形光标，没有触摸板也能浏览无编辑权限的导图；只读时框选开关不可用。

- On phones, mind maps, flowcharts, whiteboards, data views and text diagrams open in full-screen workspaces with persistent save controls. The spreadsheet function library and column options open from the bottom and let you return without losing the current search or selection. Narrow editors keep more room for the document, slide or drawing. This update also improves color-picker focus, custom table sizes, keyboard navigation for custom slide shows and English drawing controls.

  手机上的思维导图、流程图、白板、多维表格和文本绘图改为全屏编辑，保存或应用按钮保持可见。表格函数库和列选项从底部打开，返回时保留搜索内容或原选区。窄屏下为正文、幻灯片和画布留出更多空间，同时改进选色后回焦、自定义插表、放映列表键盘操作和英文绘图控件。

- Restored theme colors for error messages, keyboard focus rings and selected rows in Vue editors. The PPTX editor now highlights the current color and font schemes with the editor theme. Panels and previews use the shared theme’s borders, shadows and type styles. Signature previews keep their white background in both light and dark mode.

  修复 Vue 编辑器中错误提示、键盘焦点轮廓和选中行的颜色。PPTX 编辑器使用界面主题色标出当前配色方案和字体方案。面板和预览区改用公共主题的边框、阴影和文字样式，签名预览在明暗模式下均保持白底。

## 0.3.3

### Patch Changes

- The topic content panel now labels every field and explains what topic type, referenced topic and properties do, so they can be found and set by hand.

  主题内容面板的每个字段都有了可见标题，并说明主题类型、引用主题和属性的作用，方便手动查找和设置。

- Mind map topics can carry an XMind flag and free-text labels, drawn on the map and kept through XMind import and export, the clipboard and Agent edits. The toolbar gains Markers, Labels and Content buttons that open the topic content panel directly; the UI library adds a tag icon, and its Select no longer lengthens a scrolling container.

  思维导图主题可以设置 XMind 旗帜和文本标签，画在导图上，并在 XMind 导入导出、剪贴板与 Agent 编辑中保留。工具栏新增“标记”“标签”“内容”按钮，直接打开主题内容面板；组件库新增标签图标，下拉选择不再撑长外层滚动区域。

- Mind map topics support all seven groups of XMind's marker panel: color tags, priorities 1–7, task progress, flags, stars, people and symbols, one per group. They are drawn on the map, kept through XMind import and export, the clipboard and Agent edits, and chosen from a grouped marker picker in the topic content panel that applies each pick at once.

  思维导图主题支持 XMind 标记面板的全部七组：色标、优先级 1–7、任务进度、旗帜、星星、人像与符号，每组一个。标记画在导图上，在 XMind 导入导出、剪贴板与 Agent 编辑中保留；主题内容面板改为按组排列的标记选择区，点选即生效。

- Hosts can offer topic types with display names and suggested labels to the mind map editor. The type field becomes a searchable list that also accepts new types, topics show a type's display name, and type, reference and properties move into a folded Advanced section. Combobox options now show their descriptions.

  接入方可以为思维导图编辑器配置带显示名的主题类型和常用标签。类型改为可搜索、也可输入新值的下拉框，节点上显示类型的显示名；类型、引用与属性收进默认折叠的“高级”区域。下拉搜索框的选项现在会显示说明文字。

- Markers now have their own side panel, opened from the toolbar's Markers button or by clicking a marker on a topic; the topic content panel keeps only the link, note, labels, image and advanced fields. The chosen marker in each group is ringed so it stands out.

  标记改为独立的侧边面板，从工具栏“标记”按钮或点击主题上的标记打开；主题内容面板只保留链接、备注、标签、图片和高级项。每组中已选的标记加了外圈，更容易辨认。

- Applying a topic change no longer makes the content panel flash disabled or the selection toolbar disappear for a moment; the panel keeps focus while the change is applied.

  应用主题修改时，主题内容面板不再闪烁成禁用状态，选中主题上方的工具栏也不再短暂消失；修改生效期间面板保持焦点。

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

## 0.3.2

### Patch Changes

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

## 0.3.1

### Patch Changes

- Type on a selected mind map topic, or right after Enter creates one, to edit its text. Marks after a topic show their content on hover and open the link or the matching field on click, and they no longer cover the end of the text.

  选中思维导图主题，或按 Enter 新建主题后，直接打字即可编辑文字。主题后的标志悬停时显示内容，单击可打开链接或对应字段，也不再压住文字末尾。

- Create and reopen editable worksheet mind maps from the Drawings menu. Mind maps and flowcharts use the same workbook history, collaboration, and portable XLSX image storage.

  在工作表的绘图菜单创建和继续编辑思维导图。思维导图与流程图共用工作簿历史、协作和 XLSX 图片存储。

## 0.3.0

### Patch Changes

- Reorder sibling topics at a visible drop line, and hold Alt or Option when dragging an attached branch into empty space to detach it. Keep the add-subtopic handle available on parent topics, focus the title immediately after creation, and let native composition finish before applying map history commands.

  拖到插入线可调整同级主题的顺序，按住 Alt 或 Option 拖到空白处可分离分支。已有子主题的节点也能继续添加子主题，新建后直接聚焦标题输入框，撤销和重做会尊重原生输入法的候选状态。

## 0.2.1

## 0.2.0

### Patch Changes

- Dialogs gain a `max` size that fills the viewport and leaves a 32px margin on every side. Mind maps, whiteboards, flowcharts, data views and text diagrams opened from a document now use it, so their editors take the whole dialog.

  对话框新增 `max` 尺寸：占满视口，四周各留 32px。从文档中打开的思维导图、白板、流程图、多维表格和文本图表改用它，编辑区占满整个弹窗。

- The Markdown editor accepts host insertions through `insertions`, listed in the toolbar insert menu, the / menu and the block menus; the block is written at the place the menu opened once the host resolves it. Mind maps and flowcharts stored without a preview picture can now be previewed and downloaded from the picture drawn in the document, read-only included. The mind map editor accepts `topicActions`, host commands on the topic context menu.

  Markdown 编辑器新增 `insertions`，宿主提供的插入项出现在工具栏插入菜单、/ 菜单和块菜单中，宿主给出内容后写到打开菜单时的位置。没有保存预览图的思维导图和流程图，现在用正文里画出的图片预览和下载，只读时同样可用。思维导图编辑器新增 `topicActions`，宿主可往主题右键菜单添加命令。

- The relationship, summary and boundary panel edits whatever is selected on the canvas: its caption saves on Enter or when leaving the field, colors apply with one click from a row of swatches, and without a selection it lists the map's annotations to pick from. New annotations are selected on the canvas instead of opening the panel.

  关联线、概要与外框面板改为编辑画布上选中的对象：文字按 Enter 或离开输入框即保存，颜色点选色块立即生效；未选中时列出本图标注，点一项即可选中。新建标注后直接在画布上选中，不再自动打开面板。

- Relations, summaries and boundaries can be selected by clicking their outline or caption, then edited, restyled or deleted from a floating toolbar or with Delete. Relations attach to the nearest facing edge midpoints of their topics, so stacked topics connect side to side around their siblings.

  关联线、概要和外框可单击线条或文字选中，并通过悬浮工具栏编辑文字、设置颜色或删除，也可按 Delete 删除；关联线接到两端主题四边中最近且朝向对方的中点，同列主题从外侧边接边绕开兄弟主题。

- The mind map toolbar lays out its frequent actions as labelled buttons in the order people work — topic, subtopic (with parent and floating topics in its menu), relationship, summary, boundary, image, link, note, priority, style and structure — while the file menu, undo and redo stay icon-only like the other editors. A Pan / Select switch (H / V) chooses what dragging empty canvas does, "New from template…" and "Import…" are separate file menu items with import opening the file picker directly, editing commands live in the context menu, and narrow toolbars drop the text. New icons cover the mind map actions and marquee selection.

  思维导图工具栏把常用操作按使用顺序平铺成带文字的按钮：主题、子主题（父主题和自由主题在它的下拉里）、关联线、概要、外框、图片、链接、备注、优先级、样式、结构；文件菜单和撤销、重做与其他编辑器一致，只用图标。新增“拖动画布 / 框选”开关（快捷键 H / V），决定在空白处拖动时做什么；“从模板新建…”和“导入…”拆成文件菜单里的两项，导入直接打开选择文件的窗口；编辑类操作放在右键菜单；工具栏变窄时自动只显示图标。新增一组思维导图操作和框选图标。

- Quick drags on the mind map canvas now always land: panning, dragging topics and marquee selection apply every pointer, wheel and pinch event as it arrives instead of waiting for the next frame, so a drag released before a frame was drawn no longer snaps back or loses its selection.

  思维导图画布上的快速拖动不再失效：拖动画布、拖动主题和框选在每个指针、滚轮与捏合事件到达时立即处理，不再等到下一帧，松手过快时不会再复位或丢失选中。

- A canvas drag released outside the window now completes instead of being undone: marquee selection, panning, moving topics and dragging relation handles end at the last pointer position when the browser reports the lost pointer capture before the release.

  在窗口外松手的画布拖动现在会正常完成而不是被撤回：浏览器先报告失去指针接管、后报告松开时，框选、拖动画布、移动主题与拖动关联线手柄都会在最后位置完成。

- The mind map outline edits the map: double-click or F2 renames a topic in place, Enter adds and names a topic, Tab and Shift + Tab change its level, Alt + Shift + arrows reorder it, Delete removes it, and right-clicking offers the canvas menu. The outline lists the balanced layout's branches by side as drawn, adding a branch no longer moves the others to the other side, and editors gain `setTopicText` and an `editText` command option.

  思维导图大纲可直接编辑：双击或 F2 原地改名，Enter 新增并命名，Tab 与 Shift + Tab 调整层级，Alt + Shift + 方向键调整顺序，Delete 删除，右键提供与画布相同的菜单。大纲按画布左右分布列出分支，新增分支不再使其他分支换边；编辑器新增 `setTopicText` 接口与命令的 `editText` 选项。

- The selection toolbar's style button opens quick styles and outline shapes for the selected topics, with More formatting leading to the full format panel.

  选中主题后，悬浮工具栏的样式按钮提供快速样式与节点形状，“更多格式”进入完整格式面板。

- Mind map relations can be shaped like in XMind: while connecting, the arrow snaps to the target edge nearest the pointer, and a selected relation shows round end handles that move to another edge and square curve handles that bend the line. Relations keep their attached edges and curve handles, and XMind files bring their curve handles in and out.

  思维导图关联线可像 XMind 一样调整：连线时箭头吸附目标主题离鼠标最近的边；选中关联线后，两端圆点可拖到其他边，方形控制点可拖动调整弯曲。关联线保存所接的边与控制点，XMind 文件的控制点可导入导出。

- Mind map relationships can be drawn by selecting one topic, choosing Relationship and clicking the other topic. A panned canvas no longer jumps back when the drag is interrupted, the outline stays beside the canvas and collapses to a floating button, the toolbar has a single Select mode switch, and branch folding uses its own expand and collapse icons.

  思维导图选中一个主题后点“关联线”，再点击另一个主题即可连线；拖动画布被打断时不再跳回原位；大纲常驻画布左侧，可收起为左上角的浮动按钮；工具栏合并为一个“框选模式”开关；展开、折叠分支改用专门的图标。

- Selected topics get a floating toolbar for relations, summaries, boundaries, attachments, style and folding. Quick-add handles and the toolbar sit in a canvas overlay that pans in the same frame as the drawing, and rounded topics draw with ordinary rounded corners instead of a capsule.

  选中主题时出现悬浮工具栏，可直接添加关联线、概要、外框、附件，调整样式和展开折叠；快速添加按钮与工具栏放在随画布同帧平移的浮层中，圆角主题改为普通圆角矩形而非胶囊形。

- Mind map toolbar buttons keep their text at every width; what does not fit moves into the toolbar's overflow menu.

  思维导图工具栏按钮在任何宽度下都保留文字，放不下的按钮收进工具栏末尾的更多菜单。

## 0.1.0

### Patch Changes

- Add a dedicated `documentOutline` icon and use it for every outline entry, so the outline no longer shares the tree icon with mind maps. Quire Mind shows its own mind-map mark.

  新增专用的 `documentOutline` 大纲图标，所有大纲入口改用它，不再与思维导图共用树形图标；Quire Mind 的标识改用思维导图图标。

- The mind map toolbar now opens templates, import, export and print from a leading ☰ file menu, keeps text only on "Add child", and shows the other tools as icons. New child and sibling topics open in text editing right away, the header can be hidden with `header: false`, and shortcuts show platform keys through the shared `formatQuireKitShortcut`.

  思维导图工具栏把模板、导入、导出和打印收进最左侧的 ☰ 文件菜单，只有“子主题”保留文字，其余按钮改为图标。新建子主题和同级主题后直接进入文字编辑；可用 `header: false` 隐藏标题栏；快捷键经共用的 `formatQuireKitShortcut` 按平台显示。

- Mind map topics can carry a type, text properties and a reference to another topic in the same map (document version 7). The editor shows the type and reference as tags and edits all three in the topic content panel; agent edits merge properties by key and check that references exist; references inside copied topics follow the copies; XMind export keeps the type as a label and reports the rest.

  思维导图主题可以带类型、文本属性，以及对同一张图中另一个主题的引用（文档版本 7）。编辑器把类型和引用显示为标签，在主题内容面板中编辑这三项；Agent 修改时属性按键合并，并检查引用目标是否存在；复制主题时，片段内的引用随副本更新；导出 XMind 时类型保留为标签，其余内容报告为无法保留。

## 0.0.3

## 0.0.2

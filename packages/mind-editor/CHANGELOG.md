# @quirekit/mind-editor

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

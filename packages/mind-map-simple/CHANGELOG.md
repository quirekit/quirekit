# @quirekit/mind-map-simple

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

## 0.5.0

### Patch Changes

- Keep diagram drafts editable after a save conflict in Vue and React. Mind maps restore the selected topics or annotation, including multiple visible topics through the optional selectTopics method. Both adapters use the same preview upload and revision checks for mind maps, flowcharts and whiteboards.

  Vue 和 React 嵌入式图形保存发生冲突时，草稿仍可继续编辑。思维导图会恢复选中的主题或标注，宿主也可通过可选的 selectTopics 方法同时选中多个可见主题。两套框架在思维导图、流程图和白板上共用预览上传和版本校验。

- Add find and replace to the mind map editor. Ctrl/⌘+F opens a floating bar over the canvas that searches topic text by default, with checkboxes for labels, notes, links, relationship text and summary or boundary titles, match case, whole word and the selected branch. Enter and Shift+Enter step through matches, which open folded branches only while the bar is open and never mark the map changed; replace all is one undo step and reports skipped values. The outline search uses the same matching, and the shared search panel accepts extra product options.

  为思维导图编辑器加入查找替换。Ctrl/⌘+F 在画布右上角打开浮动查找栏，默认只查主题文字，可勾选标签、备注、链接、关联线文字和概要与外框标题，支持区分大小写、全字匹配和仅在选中分支。Enter 与 Shift+Enter 在匹配间跳转，折叠分支只在查找栏打开期间临时展开，不会把导图标为已修改；全部替换是一步撤销，并说明跳过的内容。大纲搜索使用同一套匹配规则，公共查找面板支持产品自带的额外选项。

- Large mind maps open several times faster on pages with a lot of content. Topics are measured and first drawn outside the page's own tree, and text is no longer measured again each time it is positioned.

  内容较多的页面里，大型思维导图的打开速度提高数倍：主题在页面主体之外测量并完成首次绘制，文字定位时不再重复测量。

- XMind files with large images now open: images that exceed the size limits are skipped and listed as differences, while the rest of the map imports normally. Exporting to XMind reports relationship sides that XMind cannot store. Switching to the organization chart or timeline keeps a newer document version, so maps with types, labels or newer markers can switch. Focusing a branch inside a free topic works. Elbow connectors no longer overshoot when the two ends are at nearly the same height.

  含有较大图片的 XMind 文件现在可以打开：超过大小限制的图片会被跳过并列为转换差异，其余内容照常导入。导出 XMind 时，XMind 无法保存的关联线接出边会列为差异。切换到组织结构图或时间轴时保留较高的文档版本，带类型、标签或新标记的脑图可以切换。自由主题里的分支可以“聚焦当前分支”。折线连线两端高度接近时不再多出小尖。

- Keep two-finger scrolling separate from zoom across floating controls. Select individual strokes inside frames, edit connector bends and ends, organize reusable groups, and choose sticky-note and web preview styles in Vue and React. The assistant now shows loading feedback immediately, reads the selected objects, lists supported operations, and automatically renders just the selection for visual requests, or the current page when nothing is selected. Applying edits still needs confirmation. Whiteboards, mind map relationships and text warping now share Bézier geometry.

  双指滚动经过悬浮工具栏时继续平移，捏合才缩放。Vue 和 React 白板支持在分区内框选线条、拖动连线端点和弯曲位置、分组整理收藏，以及切换便签和网页预览样式。AI 助手打开时立即显示加载状态，可读取选中的对象、列出支持的操作，模型看图时自动提供发送消息时的选区，仅在未选中对象时提供本页。应用修改仍需确认。白板、导图关系线和艺术字共用贝塞尔几何计算。

## 0.4.0

### Patch Changes

- Mind maps open and redraw about four times faster when topics hold long text: line breaks are now found with a few measurements instead of one per character, with identical results. `acceptDocument` shows a version saved by someone else in place, keeping the viewport and selection, instead of reopening the editor.

  主题文字较长的思维导图，打开和重绘快约四倍：换行只需少量测量，不再逐字测量，换行结果不变。新增 `acceptDocument`，原地显示别人保存的版本，保留视野与选中，不必重新打开编辑器。

- A read-only mind map can be moved with the mouse: dragging anywhere on the canvas, topics included, pans the view and shows the hand cursor, so maps opened without edit permission are navigable without a trackpad. The marquee switch is unavailable while the map is read-only.

  只读的思维导图可以用鼠标拖动：在画布任意位置（包括主题上）拖动都会平移画布并显示手形光标，没有触摸板也能浏览无编辑权限的导图；只读时框选开关不可用。

## 0.3.3

### Patch Changes

- Dragging a topic now attaches it to the nearest topic on that topic's child side, as XMind does, instead of only when the pointer lands on the topic; a dashed line shows the new connection, and on the main root the pointer's half chooses the left or right side.

  拖动主题时会挂接到子主题方向上最近的主题，和 XMind 一致，不再要求指针正好落在目标主题上；拖动时用虚线预览新的连接，挂到中心主题时按指针所在的半边放在左侧或右侧。

- A topic dragged near another topic now lands between that topic's children where the pointer is, with an insertion line, and a free topic released near a topic attaches to it.

  拖到其他主题附近时，会按指针位置插到该主题的子主题之间，并显示插入线；自由主题拖到其他主题附近松开也会挂接上去。

- Mind map topics can carry an XMind flag and free-text labels, drawn on the map and kept through XMind import and export, the clipboard and Agent edits. The toolbar gains Markers, Labels and Content buttons that open the topic content panel directly; the UI library adds a tag icon, and its Select no longer lengthens a scrolling container.

  思维导图主题可以设置 XMind 旗帜和文本标签，画在导图上，并在 XMind 导入导出、剪贴板与 Agent 编辑中保留。工具栏新增“标记”“标签”“内容”按钮，直接打开主题内容面板；组件库新增标签图标，下拉选择不再撑长外层滚动区域。

- Mind map topics support all seven groups of XMind's marker panel: color tags, priorities 1–7, task progress, flags, stars, people and symbols, one per group. They are drawn on the map, kept through XMind import and export, the clipboard and Agent edits, and chosen from a grouped marker picker in the topic content panel that applies each pick at once.

  思维导图主题支持 XMind 标记面板的全部七组：色标、优先级 1–7、任务进度、旗帜、星星、人像与符号，每组一个。标记画在导图上，在 XMind 导入导出、剪贴板与 Agent 编辑中保留；主题内容面板改为按组排列的标记选择区，点选即生效。

- Hosts can offer topic types with display names and suggested labels to the mind map editor. The type field becomes a searchable list that also accepts new types, topics show a type's display name, and type, reference and properties move into a folded Advanced section. Combobox options now show their descriptions.

  接入方可以为思维导图编辑器配置带显示名的主题类型和常用标签。类型改为可搜索、也可输入新值的下拉框，节点上显示类型的显示名；类型、引用与属性收进默认折叠的“高级”区域。下拉搜索框的选项现在会显示说明文字。

- Mind map pictures no longer fail to render when a topic contains a no-break space, such as a trailing space typed at the end of a topic.

  导图主题含不换行空格（例如主题末尾输入的空格）时，导图图片不再生成失败。

- Applying a topic change no longer makes the content panel flash disabled or the selection toolbar disappear for a moment; the panel keeps focus while the change is applied.

  应用主题修改时，主题内容面板不再闪烁成禁用状态，选中主题上方的工具栏也不再短暂消失；修改生效期间面板保持焦点。

## 0.3.2

## 0.3.1

### Patch Changes

- Type on a selected mind map topic, or right after Enter creates one, to edit its text. Marks after a topic show their content on hover and open the link or the matching field on click, and they no longer cover the end of the text.

  选中思维导图主题，或按 Enter 新建主题后，直接打字即可编辑文字。主题后的标志悬停时显示内容，单击可打开链接或对应字段，也不再压住文字末尾。

## 0.3.0

### Patch Changes

- Reorder sibling topics at a visible drop line, and hold Alt or Option when dragging an attached branch into empty space to detach it. Keep the add-subtopic handle available on parent topics, focus the title immediately after creation, and let native composition finish before applying map history commands.

  拖到插入线可调整同级主题的顺序，按住 Alt 或 Option 拖到空白处可分离分支。已有子主题的节点也能继续添加子主题，新建后直接聚焦标题输入框，撤销和重做会尊重原生输入法的候选状态。

## 0.2.1

## 0.2.0

### Patch Changes

- Relations, summaries and boundaries can be selected by clicking their outline or caption, then edited, restyled or deleted from a floating toolbar or with Delete. Relations attach to the nearest facing edge midpoints of their topics, so stacked topics connect side to side around their siblings.

  关联线、概要和外框可单击线条或文字选中，并通过悬浮工具栏编辑文字、设置颜色或删除，也可按 Delete 删除；关联线接到两端主题四边中最近且朝向对方的中点，同列主题从外侧边接边绕开兄弟主题。

- The mind map toolbar lays out its frequent actions as labelled buttons in the order people work — topic, subtopic (with parent and floating topics in its menu), relationship, summary, boundary, image, link, note, priority, style and structure — while the file menu, undo and redo stay icon-only like the other editors. A Pan / Select switch (H / V) chooses what dragging empty canvas does, "New from template…" and "Import…" are separate file menu items with import opening the file picker directly, editing commands live in the context menu, and narrow toolbars drop the text. New icons cover the mind map actions and marquee selection.

  思维导图工具栏把常用操作按使用顺序平铺成带文字的按钮：主题、子主题（父主题和自由主题在它的下拉里）、关联线、概要、外框、图片、链接、备注、优先级、样式、结构；文件菜单和撤销、重做与其他编辑器一致，只用图标。新增“拖动画布 / 框选”开关（快捷键 H / V），决定在空白处拖动时做什么；“从模板新建…”和“导入…”拆成文件菜单里的两项，导入直接打开选择文件的窗口；编辑类操作放在右键菜单；工具栏变窄时自动只显示图标。新增一组思维导图操作和框选图标。

- Quick drags on the mind map canvas now always land: panning, dragging topics and marquee selection apply every pointer, wheel and pinch event as it arrives instead of waiting for the next frame, so a drag released before a frame was drawn no longer snaps back or loses its selection.

  思维导图画布上的快速拖动不再失效：拖动画布、拖动主题和框选在每个指针、滚轮与捏合事件到达时立即处理，不再等到下一帧，松手过快时不会再复位或丢失选中。

- A canvas drag released outside the window now completes instead of being undone: marquee selection, panning, moving topics and dragging relation handles end at the last pointer position when the browser reports the lost pointer capture before the release.

  在窗口外松手的画布拖动现在会正常完成而不是被撤回：浏览器先报告失去指针接管、后报告松开时，框选、拖动画布、移动主题与拖动关联线手柄都会在最后位置完成。

- Mind map canvas input works like design tools: a trackpad pinch zooms in Safari and desktop WebViews as well as Chrome, two-finger scrolling follows the fingers, dragging empty canvas pans (Shift-drag draws the marquee, holding Space pans from anywhere), and Ctrl/⌘ + wheel zooms in measured steps. Editing a topic's text no longer shifts or loosens it in WebKit, selected text is visible on filled topics, and pasting an indented outline (including a mind map copied from another app) keeps its hierarchy instead of flattening it.

  思维导图画布的操作改为和设计工具一致：除 Chrome 外，Safari 和桌面端 WebView 里也能用触控板捏合缩放，双指滑动跟手平移，拖动空白处移动画布（按住 Shift 拖动框选，按住空格可从任意位置拖动画布），Ctrl/⌘ + 滚轮按固定步长缩放。WebKit 中双击编辑主题时文字不再变宽、跳动，有填充色的主题上也能看清选中的文字；粘贴带缩进的大纲（包括从其他应用复制来的思维导图）会保留层级，不再全部变成同级主题。

- A selected topic shows theme-colored "+" handles that add a subtopic on the side its branch grows and a sibling below (organization and timeline layouts: below and to the right); a topic with children offers the sibling handle only. Fold controls look like connector joints — a hollow dot, or the hidden-topic count when collapsed — so they are no longer mistaken for "+". Dragging a topic is no longer cancelled or shifted by trackpad scroll events while the button is held.

  选中主题时显示主题色的“+”：一个按分支生长方向新增子主题，一个在下方新增同级主题（组织结构图和时间轴为下方与右侧）；已有子主题的节点只显示同级“+”。展开收起控件改为连线接头上的空心圆点，折叠时显示收起的主题数量，不再和“+”混淆。拖动主题时，触控板产生的滚动不再取消拖动或让画布跟着移动。

- The mind map outline edits the map: double-click or F2 renames a topic in place, Enter adds and names a topic, Tab and Shift + Tab change its level, Alt + Shift + arrows reorder it, Delete removes it, and right-clicking offers the canvas menu. The outline lists the balanced layout's branches by side as drawn, adding a branch no longer moves the others to the other side, and editors gain `setTopicText` and an `editText` command option.

  思维导图大纲可直接编辑：双击或 F2 原地改名，Enter 新增并命名，Tab 与 Shift + Tab 调整层级，Alt + Shift + 方向键调整顺序，Delete 删除，右键提供与画布相同的菜单。大纲按画布左右分布列出分支，新增分支不再使其他分支换边；编辑器新增 `setTopicText` 接口与命令的 `editText` 选项。

- Opening a mind map no longer counts as an edit: the undo baseline is recorded even when the editor starts read-only, so enabling editing leaves no empty recovery draft and a discarded draft stays discarded.

  打开思维导图不再被当成一次编辑：编辑器以只读方式启动时也会记录撤销基线，切换为可编辑后不会生成空的恢复草稿，丢弃过的草稿不会再次出现。

- Choosing a relation's target previews the same curve the relation is saved with, and double-clicking an annotation caption or a relation line edits its caption in place. Keys typed into on-canvas controls no longer trigger canvas shortcuts.

  选择关联线目标时预览与保存后一致的曲线；双击标注文字或关联线即可原地编辑文字；画布浮层控件中的按键不再触发画布快捷键。

- Mind map relations can be shaped like in XMind: while connecting, the arrow snaps to the target edge nearest the pointer, and a selected relation shows round end handles that move to another edge and square curve handles that bend the line. Relations keep their attached edges and curve handles, and XMind files bring their curve handles in and out.

  思维导图关联线可像 XMind 一样调整：连线时箭头吸附目标主题离鼠标最近的边；选中关联线后，两端圆点可拖到其他边，方形控制点可拖动调整弯曲。关联线保存所接的边与控制点，XMind 文件的控制点可导入导出。

- Mind map relationships can be drawn by selecting one topic, choosing Relationship and clicking the other topic. A panned canvas no longer jumps back when the drag is interrupted, the outline stays beside the canvas and collapses to a floating button, the toolbar has a single Select mode switch, and branch folding uses its own expand and collapse icons.

  思维导图选中一个主题后点“关联线”，再点击另一个主题即可连线；拖动画布被打断时不再跳回原位；大纲常驻画布左侧，可收起为左上角的浮动按钮；工具栏合并为一个“框选模式”开关；展开、折叠分支改用专门的图标。

- Selected topics get a floating toolbar for relations, summaries, boundaries, attachments, style and folding. Quick-add handles and the toolbar sit in a canvas overlay that pans in the same frame as the drawing, and rounded topics draw with ordinary rounded corners instead of a capsule.

  选中主题时出现悬浮工具栏，可直接添加关联线、概要、外框、附件，调整样式和展开折叠；快速添加按钮与工具栏放在随画布同帧平移的浮层中，圆角主题改为普通圆角矩形而非胶囊形。

## 0.1.0

### Patch Changes

- The mind map toolbar now opens templates, import, export and print from a leading ☰ file menu, keeps text only on "Add child", and shows the other tools as icons. New child and sibling topics open in text editing right away, the header can be hidden with `header: false`, and shortcuts show platform keys through the shared `formatQuireKitShortcut`.

  思维导图工具栏把模板、导入、导出和打印收进最左侧的 ☰ 文件菜单，只有“子主题”保留文字，其余按钮改为图标。新建子主题和同级主题后直接进入文字编辑；可用 `header: false` 隐藏标题栏；快捷键经共用的 `formatQuireKitShortcut` 按平台显示。

- Keep topic text in place when a topic enters text editing: the editing box now sits exactly over the canvas text instead of dropping by its extra line spacing.

  主题进入文字编辑时文字保持原位：编辑框与画布文字精确重合，不再因多出的行距向下偏移。

- Mind map topics can carry a type, text properties and a reference to another topic in the same map (document version 7). The editor shows the type and reference as tags and edits all three in the topic content panel; agent edits merge properties by key and check that references exist; references inside copied topics follow the copies; XMind export keeps the type as a label and reports the rest.

  思维导图主题可以带类型、文本属性，以及对同一张图中另一个主题的引用（文档版本 7）。编辑器把类型和引用显示为标签，在主题内容面板中编辑这三项；Agent 修改时属性按键合并，并检查引用目标是否存在；复制主题时，片段内的引用随副本更新；导出 XMind 时类型保留为标签，其余内容报告为无法保留。

## 0.0.3

## 0.0.2

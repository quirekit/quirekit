# @quirekit/mind-map

## 0.5.4

### Patch Changes

- Mind map labels can be coloured. Click the dot on a label to choose red, orange, yellow, green, blue or purple, or any other colour with the colour picker; every topic with the same label changes together, and the default stays grey. Label text turns dark on light colours. Maps with coloured labels are saved as document version 10, which earlier releases cannot open. TagsInput gains an `itemStart` slot (`renderItemStart` in React) for content before the tag text.

  思维导图的标签可以设置颜色。点标签上的圆点，选红、橙、黄、绿、蓝、紫，或用取色器选任意颜色，全图相同的标签一起变色，默认仍是灰色。选浅色时标签文字自动变深。设过标签颜色的导图保存为文档版本 10，旧版本无法打开。TagsInput 新增 `itemStart` 插槽（React 为 `renderItemStart`），用来在标签文字前放内容。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Whiteboard notes, linked text and page or selection exports now use editable QMind files by default for mind maps. The web mind map editor opens and saves the same .qmind files as the native editor. Older JSON copies still work for comparisons. Choose XMind explicitly to export an exchange copy.

  白板笔记、全板关联文字、整页和选区导出思维导图时默认使用 QMind。网页导图编辑器可以打开并保存与原生编辑器互通的 .qmind 文件。旧版 JSON 副本仍能对照更新，选择 XMind 后才会导出交换副本。

## 0.5.0

### Patch Changes

- Add renderer-independent find and replace for mind maps: topic text by default, with optional labels, notes, links, relationship captions and summary or boundary captions, case and whole-word options, branch limits, and replacements that never split a character and skip values that would become invalid. XMind relationship captions are now shortened at a whole character.

  为思维导图新增与界面无关的查找替换：默认只查主题文字，可选标签、备注、链接、关联线文字与概要、外框标题，支持区分大小写、全字匹配和限定分支；替换不会切断字符，替换后不合法的内容会跳过。导入 XMind 时，过长的关联线文字也改为按完整字符截断。

- XMind files with large images now open: images that exceed the size limits are skipped and listed as differences, while the rest of the map imports normally. Exporting to XMind reports relationship sides that XMind cannot store. Switching to the organization chart or timeline keeps a newer document version, so maps with types, labels or newer markers can switch. Focusing a branch inside a free topic works. Elbow connectors no longer overshoot when the two ends are at nearly the same height.

  含有较大图片的 XMind 文件现在可以打开：超过大小限制的图片会被跳过并列为转换差异，其余内容照常导入。导出 XMind 时，XMind 无法保存的关联线接出边会列为差异。切换到组织结构图或时间轴时保留较高的文档版本，带类型、标签或新标记的脑图可以切换。自由主题里的分支可以“聚焦当前分支”。折线连线两端高度接近时不再多出小尖。

- XMind import shortens overlong labels at a whole character, so a file exported afterwards stays valid JSON. When images exceed the resource limits, the ones earlier in the map are kept first.

  导入 XMind 时，过长的标签按完整字符截短，之后导出的文件仍是合规 JSON。图片超过资源限额时，优先保留脑图里靠前的图片。

## 0.4.0

### Patch Changes

- New mind maps accept topics whose parent repeats the central topic's text and place them under the central topic.

  新建思维导图时，父主题写成中心主题文字的子主题会挂到中心主题下。

## 0.3.3

### Patch Changes

- Dragging a topic now attaches it to the nearest topic on that topic's child side, as XMind does, instead of only when the pointer lands on the topic; a dashed line shows the new connection, and on the main root the pointer's half chooses the left or right side.

  拖动主题时会挂接到子主题方向上最近的主题，和 XMind 一致，不再要求指针正好落在目标主题上；拖动时用虚线预览新的连接，挂到中心主题时按指针所在的半边放在左侧或右侧。

- Mind map topics can carry an XMind flag and free-text labels, drawn on the map and kept through XMind import and export, the clipboard and Agent edits. The toolbar gains Markers, Labels and Content buttons that open the topic content panel directly; the UI library adds a tag icon, and its Select no longer lengthens a scrolling container.

  思维导图主题可以设置 XMind 旗帜和文本标签，画在导图上，并在 XMind 导入导出、剪贴板与 Agent 编辑中保留。工具栏新增“标记”“标签”“内容”按钮，直接打开主题内容面板；组件库新增标签图标，下拉选择不再撑长外层滚动区域。

- Mind map topics support all seven groups of XMind's marker panel: color tags, priorities 1–7, task progress, flags, stars, people and symbols, one per group. They are drawn on the map, kept through XMind import and export, the clipboard and Agent edits, and chosen from a grouped marker picker in the topic content panel that applies each pick at once.

  思维导图主题支持 XMind 标记面板的全部七组：色标、优先级 1–7、任务进度、旗帜、星星、人像与符号，每组一个。标记画在导图上，在 XMind 导入导出、剪贴板与 Agent 编辑中保留；主题内容面板改为按组排列的标记选择区，点选即生效。

## 0.3.2

## 0.3.1

## 0.3.0

### Patch Changes

- Reorder sibling topics at a visible drop line, and hold Alt or Option when dragging an attached branch into empty space to detach it. Keep the add-subtopic handle available on parent topics, focus the title immediately after creation, and let native composition finish before applying map history commands.

  拖到插入线可调整同级主题的顺序，按住 Alt 或 Option 拖到空白处可分离分支。已有子主题的节点也能继续添加子主题，新建后直接聚焦标题输入框，撤销和重做会尊重原生输入法的候选状态。

## 0.2.1

## 0.2.0

### Patch Changes

- Mind map canvas input works like design tools: a trackpad pinch zooms in Safari and desktop WebViews as well as Chrome, two-finger scrolling follows the fingers, dragging empty canvas pans (Shift-drag draws the marquee, holding Space pans from anywhere), and Ctrl/⌘ + wheel zooms in measured steps. Editing a topic's text no longer shifts or loosens it in WebKit, selected text is visible on filled topics, and pasting an indented outline (including a mind map copied from another app) keeps its hierarchy instead of flattening it.

  思维导图画布的操作改为和设计工具一致：除 Chrome 外，Safari 和桌面端 WebView 里也能用触控板捏合缩放，双指滑动跟手平移，拖动空白处移动画布（按住 Shift 拖动框选，按住空格可从任意位置拖动画布），Ctrl/⌘ + 滚轮按固定步长缩放。WebKit 中双击编辑主题时文字不再变宽、跳动，有填充色的主题上也能看清选中的文字；粘贴带缩进的大纲（包括从其他应用复制来的思维导图）会保留层级，不再全部变成同级主题。

- Mind map relations can be shaped like in XMind: while connecting, the arrow snaps to the target edge nearest the pointer, and a selected relation shows round end handles that move to another edge and square curve handles that bend the line. Relations keep their attached edges and curve handles, and XMind files bring their curve handles in and out.

  思维导图关联线可像 XMind 一样调整：连线时箭头吸附目标主题离鼠标最近的边；选中关联线后，两端圆点可拖到其他边，方形控制点可拖动调整弯曲。关联线保存所接的边与控制点，XMind 文件的控制点可导入导出。

## 0.1.0

### Patch Changes

- Mind map topics can carry a type, text properties and a reference to another topic in the same map (document version 7). The editor shows the type and reference as tags and edits all three in the topic content panel; agent edits merge properties by key and check that references exist; references inside copied topics follow the copies; XMind export keeps the type as a label and reports the rest.

  思维导图主题可以带类型、文本属性，以及对同一张图中另一个主题的引用（文档版本 7）。编辑器把类型和引用显示为标签，在主题内容面板中编辑这三项；Agent 修改时属性按键合并，并检查引用目标是否存在；复制主题时，片段内的引用随副本更新；导出 XMind 时类型保留为标签，其余内容报告为无法保留。

## 0.0.3

## 0.0.2

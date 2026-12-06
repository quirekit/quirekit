# @quirekit/mind-map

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

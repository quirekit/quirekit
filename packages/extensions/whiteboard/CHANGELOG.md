# @quirekit/extension-whiteboard

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Arrange selected whiteboard nodes from left to right or top to bottom using their existing connections. Programmatic edits and AI commands keep labels, note decorations and arrows editable, and reject updates that would change locked objects.

  程序和 AI 可以沿现有连线从左到右或从上到下整理指定白板节点。排版后文字、便签装饰和箭头仍可编辑，涉及修改锁定对象的请求会被拒绝。

## 0.5.0

### Patch Changes

- Keep two-finger scrolling separate from zoom across floating controls. Select individual strokes inside frames, edit connector bends and ends, organize reusable groups, and choose sticky-note and web preview styles in Vue and React. The assistant now shows loading feedback immediately, reads the selected objects, lists supported operations, and automatically renders just the selection for visual requests, or the current page when nothing is selected. Applying edits still needs confirmation. Whiteboards, mind map relationships and text warping now share Bézier geometry.

  双指滚动经过悬浮工具栏时继续平移，捏合才缩放。Vue 和 React 白板支持在分区内框选线条、拖动连线端点和弯曲位置、分组整理收藏，以及切换便签和网页预览样式。AI 助手打开时立即显示加载状态，可读取选中的对象、列出支持的操作，模型看图时自动提供发送消息时的选区，仅在未选中对象时提供本页。应用修改仍需确认。白板、导图关系线和艺术字共用贝塞尔几何计算。

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

### Patch Changes

- Export `TextStyleAttributeExtensionOptions` and `WhiteboardStorage`, so extensions built on these packages can emit their own type declarations.

  导出 `TextStyleAttributeExtensionOptions` 与 `WhiteboardStorage`，基于这两个包扩展的代码可以正常生成自己的类型声明。

## 0.0.2

### Patch Changes

- Undo and redo of a whiteboard or mind map save now advance its revision instead of restoring the older one, so every write of the object moves its revision forward and collaboration can tell a stale concurrent save from a local undo. Pasting a whiteboard gives the copy a new identity, as mind maps already did.

  撤销、重做白板或思维导图的保存时，版本号继续递增而不是退回旧值，每次写入都推进版本，协同可以区分并发的过期保存与本地撤销。粘贴白板时副本获得新的身份，与思维导图一致。

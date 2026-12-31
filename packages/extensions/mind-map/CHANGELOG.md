# @quirekit/extension-mind-map

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

## 0.4.0

## 0.3.3

### Patch Changes

- Mind map topics support all seven groups of XMind's marker panel: color tags, priorities 1–7, task progress, flags, stars, people and symbols, one per group. They are drawn on the map, kept through XMind import and export, the clipboard and Agent edits, and chosen from a grouped marker picker in the topic content panel that applies each pick at once.

  思维导图主题支持 XMind 标记面板的全部七组：色标、优先级 1–7、任务进度、旗帜、星星、人像与符号，每组一个。标记画在导图上，在 XMind 导入导出、剪贴板与 Agent 编辑中保留；主题内容面板改为按组排列的标记选择区，点选即生效。

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2

### Patch Changes

- Undo and redo of a whiteboard or mind map save now advance its revision instead of restoring the older one, so every write of the object moves its revision forward and collaboration can tell a stale concurrent save from a local undo. Pasting a whiteboard gives the copy a new identity, as mind maps already did.

  撤销、重做白板或思维导图的保存时，版本号继续递增而不是退回旧值，每次写入都推进版本，协同可以区分并发的过期保存与本地撤销。粘贴白板时副本获得新的身份，与思维导图一致。

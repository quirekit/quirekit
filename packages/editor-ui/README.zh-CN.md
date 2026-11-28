# @quirekit/editor-ui

[English](./README.md) | 简体中文

为编辑器工具栏、建议列表、块菜单和拖动操作提供可复用的界面逻辑。

## 安装

```bash
npm install @quirekit/editor-ui
```

## 使用方式

自建编辑器界面时按功能使用根入口的控制器；Vue 界面从 `@quirekit/editor-ui/vue` 导入。文档的实际修改仍通过 Core 命令完成。

仅需表格操作条时，从 `@quirekit/editor-ui/vue/table` 导入 `EditorUITableChrome` 与配套几何、轨道工具，
并加载 `@quirekit/editor-ui/styles.css`。该入口接收客户区/滚动区矩形与选择、插入、尺寸变更回调，
不挂载文档或输入引擎；Classic 和 OFD 等适配器各自保有模型、选区和事务权威。

`documentRoot` 可指定其他绘制后端的文档表面，用于发现真实边界上的悬停和尺寸手柄。
`constrainResize(request)` 接收未缩放的源 CSS 像素尺寸，返回宿主模型允许的尺寸；预览与最终
提交使用同一约束，非有限值或非正数取消手势。布局身份改变、Escape 或失去捕获均取消预览。

从 `@quirekit/editor-ui/vue/formatting` 复用 `EditorUIFontField`、`EditorUIStyleField`。
样式字段接收选项、当前值及 `item` 预览插槽，不拥有文档样式模型。字号选项与输入解析通过
`createEditorFontSizeOptions`、`resolveEditorFontSizeControlValue` 和 `resolveEditorFontSizeSelection`
共用中文字号名称、数值预设与半磅精度；宿主仍负责提交命令和恢复选区。

`@quirekit/editor-ui/vue/table` 还提供 `EditorUITableBorderPanel`：边框范围图标、线型、磅值和颜色共用同一呈现。
宿主传入支持的操作、当前值、禁用原因和本地化标签，并处理 `select/style/width/flushWidth/color` 事件。
`createEditorUIBorderWidthInput(readTarget, commit)` 只合并 300ms 内的线宽输入意图；切换目标、关闭或销毁时取消，
Enter/失焦时刷新。它不修改模型，不延迟选区或绘制订阅。

同一入口的 `EditorUITableStylePanel` 和 `EditorUITableStylePreview` 共用表格样式图库、区域开关和保留格式选项。
宿主传入已解析的缩略图单元格/画笔、选项及本地化标签，处理 `select/option/keepFormatting` 事件。
预览使用独立 SVG 坐标，共边只绘制一次；样式继承、格式单位、事务和选区恢复仍归宿主，不依赖 Word 注册表或 OFD XML。

同一入口的 `EditorUITableSplitPanel` 为 Classic 和 OFD 共用拆分表单，接收字符串 `rows/columns` 草稿、
`available/disabled/feedback` 与 `label(zh, en)` 本地化函数，通过 `update:rows/update:columns/apply` 发出意图。
预设、有效行列数、目标过期、实际提交和焦点恢复由消费者负责，组件不拥有任何文档模型。

## 相关说明

- [相关包](../ui/README.zh-CN.md)

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。

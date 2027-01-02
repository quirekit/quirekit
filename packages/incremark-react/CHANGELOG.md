# @quirekit/incremark-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Markdown readers now preserve code folding during edits and reset it when another document opens. The React reader keeps host permissions independent of the reading view and skips selection-only projections. React integrations can use the same snapshot and code-body helpers as Vue.

  Markdown 阅读视图会在编辑时保留代码块的折叠状态，打开另一份文档时恢复默认状态。React 阅读视图保留宿主设置的编辑权限，单独移动选区时跳过正文重绘。React 接入方也能使用与 Vue 相同的快照比较和代码正文提取方法。

- Vue and React readers now use the same rich prose components and localized code controls. Custom code renderers and safe HTML children stay inside collapsible source blocks, and streamed formulas and diagrams update their existing previews in place.

  Vue 和 React 阅读视图统一使用富文本组件和本地化代码控件。可折叠的代码块会保留自定义代码渲染和净化后的 HTML 子节点。流式更新公式和图形时会复用当前预览。

- React Markdown uses the shared reading styles and components, comment threads and file actions. Open embedded diagrams and tables for editing, review history and choose an export template in the workspace.

  React Markdown 复用阅读样式与组件、批注会话和文件操作。可在工作区编辑内嵌图形及表格、查看历史记录并选择导出模板。

- The Markdown reader accepts React 18 and 19, matching the chat and UI packages. React 18 applications can install the reader with strict peer checks enabled.

  Markdown 阅读组件支持 React 18 和 19，与聊天和 UI 组件的版本要求一致。React 18 应用可以在开启严格对等依赖检查时安装阅读组件。

## 0.4.0

### Patch Changes

- Both Incremark READMEs now link to the other framework’s reader and to `@quirekit/incremark-core` for standalone Markdown parsing.

  在 Incremark 的 Vue 和 React 版 README 顶部，可以切换到另一框架的接入说明，也可以直接查看独立解析包 `@quirekit/incremark-core` 的用法。

- `useMarkdownSource` in the Vue entry now returns the exported `MarkdownSourceRefs` type, and the React `options` documentation states that a new options object restarts parsing.

  Vue 入口的 `useMarkdownSource` 返回新导出的 `MarkdownSourceRefs` 类型；React 的 `options` 说明改为：传入新的配置对象会重新开始解析。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2

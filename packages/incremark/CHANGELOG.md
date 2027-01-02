# @quirekit/incremark

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- The Vue reader’s public styles.css entry now resolves the same KaTeX fonts and preview rules already used by its components, including when imported directly by an application.

  Vue 阅读器修复了 styles.css 公开入口，应用直接引入时可加载与组件相同的 KaTeX 字体和预览样式。

- Vue and React readers now use the same rich prose components and localized code controls. Custom code renderers and safe HTML children stay inside collapsible source blocks, and streamed formulas and diagrams update their existing previews in place.

  Vue 和 React 阅读视图统一使用富文本组件和本地化代码控件。可折叠的代码块会保留自定义代码渲染和净化后的 HTML 子节点。流式更新公式和图形时会复用当前预览。

- Vue Markdown exposes the same `quire-markdown` class on the prose root as React, so both readers can use the same host styling without a wrapper.

  Vue Markdown 与 React 在正文根节点上提供相同的 `quire-markdown` 类名，两端可直接共用宿主样式，无需额外容器。

- React Markdown uses the shared reading styles and components, comment threads and file actions. Open embedded diagrams and tables for editing, review history and choose an export template in the workspace.

  React Markdown 复用阅读样式与组件、批注会话和文件操作。可在工作区编辑内嵌图形及表格、查看历史记录并选择导出模板。

## 0.4.0

### Patch Changes

- Both Incremark READMEs now link to the other framework’s reader and to `@quirekit/incremark-core` for standalone Markdown parsing.

  在 Incremark 的 Vue 和 React 版 README 顶部，可以切换到另一框架的接入说明，也可以直接查看独立解析包 `@quirekit/incremark-core` 的用法。

- `useMarkdownSource` in the Vue entry now returns the exported `MarkdownSourceRefs` type, and the React `options` documentation states that a new options object restarts parsing.

  Vue 入口的 `useMarkdownSource` 返回新导出的 `MarkdownSourceRefs` 类型；React 的 `options` 说明改为：传入新的配置对象会重新开始解析。

- Restored theme colors for error messages, keyboard focus rings and selected rows in Vue editors. The PPTX editor now highlights the current color and font schemes with the editor theme. Panels and previews use the shared theme’s borders, shadows and type styles. Signature previews keep their white background in both light and dark mode.

  修复 Vue 编辑器中错误提示、键盘焦点轮廓和选中行的颜色。PPTX 编辑器使用界面主题色标出当前配色方案和字体方案。面板和预览区改用公共主题的边框、阴影和文字样式，签名预览在明暗模式下均保持白底。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Show a filled stop control, keep multiline drafts editable during generation, and show answer code expanded. Chat preserves partial and historical replies, reports skipped edits and confirmed document changes in tool summaries, and lets users return an interrupted request to their draft.

  聊天生成时显示实心停止按钮并支持继续编辑多行草稿，回复中的代码默认展开。聊天面板保留中断和历史回复，在工具摘要中区分未执行的编辑、已写入的修改和结果未确认的操作，并支持将中断的原请求取回草稿。

## 0.0.3

## 0.0.2

# @quirekit/incremark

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

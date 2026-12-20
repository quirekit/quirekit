# @quirekit/math-ui

## 0.4.0

### Patch Changes

- The Word editor now edits formulas in a centered dialog titled Insert equation or Edit equation, like the other QuireKit editors. Escape closes an open template library first and keeps the draft, and clicking outside no longer discards a changed formula. `MathAuthoringPanel` emits `dirtyChange` when the draft starts or stops differing from the opened source. The highlight around the edited part now lines up with the formula when the editor opens inside an animated dialog.

  Word 编辑器的公式改为在居中的对话框里编辑，标题为“插入公式”或“编辑公式”，与其他 QuireKit 编辑器一致。模板库打开时按 Esc 只收起模板库，草稿保留；公式有改动时点对话框外面不再关闭。`MathAuthoringPanel` 新增 `dirtyChange` 事件，在草稿与打开时的源码变得不同或恢复相同时触发。公式在带动画的对话框中打开时，当前编辑位置的外框不再偏移。

- Vue and React buttons now support rich content such as thumbnails and multi-line summaries with native keyboard activation and visible focus. Editor controls use shared sizing, theme and label styles. Narrow screens keep document settings and chat actions within reach, and dialogs inherit the active editor’s appearance.

  Vue 和 React 按钮现在可以直接承载缩略图和多行摘要，保留键盘操作和可见焦点。编辑器控件统一使用共享的尺寸、主题和标签样式。窄屏下文档设置和对话操作更容易触达，弹窗跟随当前编辑器的外观。

- On phones, mind maps, flowcharts, whiteboards, data views and text diagrams open in full-screen workspaces with persistent save controls. The spreadsheet function library and column options open from the bottom and let you return without losing the current search or selection. Narrow editors keep more room for the document, slide or drawing. This update also improves color-picker focus, custom table sizes, keyboard navigation for custom slide shows and English drawing controls.

  手机上的思维导图、流程图、白板、多维表格和文本绘图改为全屏编辑，保存或应用按钮保持可见。表格函数库和列选项从底部打开，返回时保留搜索内容或原选区。窄屏下为正文、幻灯片和画布留出更多空间，同时改进选色后回焦、自定义插表、放映列表键盘操作和英文绘图控件。

- Restored theme colors for error messages, keyboard focus rings and selected rows in Vue editors. The PPTX editor now highlights the current color and font schemes with the editor theme. Panels and previews use the shared theme’s borders, shadows and type styles. Signature previews keep their white background in both light and dark mode.

  修复 Vue 编辑器中错误提示、键盘焦点轮廓和选中行的颜色。PPTX 编辑器使用界面主题色标出当前配色方案和字体方案。面板和预览区改用公共主题的边框、阴影和文字样式，签名预览在明暗模式下均保持白底。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The formula panel names its LaTeX source box once, under the toggle that opens it, and the toggle lines up with the formula input.

  公式面板的 LaTeX 源码框只在展开开关处写一次名称，开关与公式输入框左对齐。

## 0.1.0

## 0.0.3

## 0.0.2

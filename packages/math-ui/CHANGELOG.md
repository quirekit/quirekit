# @quirekit/math-ui

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Use the same Word field forms, paste diagnostics, JSON resources, review labels and PDF comparison in Vue and React. React projects can install these editors without Vue. Vue consumers of the UI entry should provide Vue and Ark UI Vue.

  Vue 和 React 共用 Word 域表单、粘贴诊断、JSON 资源处理、审阅标签和 PDF 对比。React 项目可独立安装编辑器。使用 Vue 组件入口时请提供 Vue 和 Ark UI Vue。

- Use the same font catalog, signature and seal drafts, anchored overlay positioning and formula controls in Vue and React. The React font picker loads remote fonts on demand and supports managing custom sources.

  Vue 和 React 复用字体目录、签名与印章草稿、浮层定位及公式控件。React 字体选择器支持按需加载远程字体和管理自定义字体源。

- Open and edit every equation Word can write. Colors, sizes, bookmarks, tracked changes and spacing settings of an imported equation now stay in place when another part of it is edited, instead of making the whole equation read-only, and are drawn as in Word. The formula language and template gallery gain left scripts, skewed and linear fractions, cancellation, boxes with chosen sides, brackets over and under, harpoon arrows and equation numbers. `updateOmml` applies a LaTeX edit to an existing OMML formula.

  Word 能写出的公式现在都能打开和编辑。导入公式中的颜色、字号、书签、修订和间距设置不再使整条公式只读，改动其他部分时原位保留，并按 Word 的样子显示。公式语法和模板库新增左侧上下标、斜分数与线性分数、约分划线、可选边框、上下方括线、可逆反应箭头和方程编号。`updateOmml` 可把 LaTeX 修改合并进已有的 OMML 公式。

- Vue and React share formula search and matrix insertion, video previews, official document fields, bookmarks, workbook proofing, print and export settings, and OFD phonetic guides and sorting. Both editors keep video replacements bound to the original object while its poster loads. React now supports direct PDF form entry, workbook image watermarks, and previewing the fields and records of a multi-view table before download.

  Vue 和 React 共用公式搜索和矩阵插入、视频预览、公文要素、书签、工作簿校对、打印与导出设置，以及 OFD 拼音指南和多关键字排序。加载封面期间，即使视频位置变化，两端也只替换原视频。React 支持在 PDF 页面直接填表、为工作表导出的图片添加水印，并在下载多维表格前预览字段和记录。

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

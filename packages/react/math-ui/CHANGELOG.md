# @quirekit/math-ui-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- Use the same font catalog, signature and seal drafts, anchored overlay positioning and formula controls in Vue and React. The React font picker loads remote fonts on demand and supports managing custom sources.

  Vue 和 React 复用字体目录、签名与印章草稿、浮层定位及公式控件。React 字体选择器支持按需加载远程字体和管理自定义字体源。

- Open and edit every equation Word can write. Colors, sizes, bookmarks, tracked changes and spacing settings of an imported equation now stay in place when another part of it is edited, instead of making the whole equation read-only, and are drawn as in Word. The formula language and template gallery gain left scripts, skewed and linear fractions, cancellation, boxes with chosen sides, brackets over and under, harpoon arrows and equation numbers. `updateOmml` applies a LaTeX edit to an existing OMML formula.

  Word 能写出的公式现在都能打开和编辑。导入公式中的颜色、字号、书签、修订和间距设置不再使整条公式只读，改动其他部分时原位保留，并按 Word 的样子显示。公式语法和模板库新增左侧上下标、斜分数与线性分数、约分划线、可选边框、上下方括线、可逆反应箭头和方程编号。`updateOmml` 可把 LaTeX 修改合并进已有的 OMML 公式。

- Vue and React share formula search and matrix insertion, video previews, official document fields, bookmarks, workbook proofing, print and export settings, and OFD phonetic guides and sorting. Both editors keep video replacements bound to the original object while its poster loads. React now supports direct PDF form entry, workbook image watermarks, and previewing the fields and records of a multi-view table before download.

  Vue 和 React 共用公式搜索和矩阵插入、视频预览、公文要素、书签、工作簿校对、打印与导出设置，以及 OFD 拼音指南和多关键字排序。加载封面期间，即使视频位置变化，两端也只替换原视频。React 支持在 PDF 页面直接填表、为工作表导出的图片添加水印，并在下载多维表格前预览字段和记录。

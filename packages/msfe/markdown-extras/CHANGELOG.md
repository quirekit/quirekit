# @quirekit/msfe-markdown-extras

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Upgrade Mermaid to 12.4.1. Mind map labels stay centered in circles, rectangles and hexagons without a patched install.

  升级 Mermaid 到 12.4.1。思维导图在圆形、矩形和六边形中的文字直接居中，安装时不再需要补丁。

## 0.5.0

### Patch Changes

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

## 0.4.0

### Patch Changes

- Editing Markdown now always gives the same structure as opening the document again: breaking a table's delimiter row returns its rows to the paragraph above, and front matter is recognized as soon as its first line starts the document. A term and its description no longer join across separate quotes.

  编辑 Markdown 时的结构现在与重新打开文档完全一致：破坏表格分隔行后，表格文字会回到上方段落；文档属性区的首行移到文首后立即识别。定义列表的词条和说明不再跨引用块相连。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Agents edit Markdown documents more reliably: every operation of a `document_edit` call resolves against the blocks the model read, so a block can be replaced and then appended to or inserted after in the same call, and several `replace_all` operations apply together; `replace` takes `through` to overwrite a range of blocks; reads and edit results name the blocks others changed since the model last saw the document; a block keeps its id when someone types at its start. Containers written as `:::warning` without a space are recognized, `insertPicture` accepts site-relative image addresses such as `/assets/a.png`, and text diagrams sanitize correctly in headless hosts.

  智能体编辑 Markdown 文档更可靠：`document_edit` 一次调用中的所有操作都按模型读到的块解析，同一调用里可以先替换某块再追加或在其后插入，多个 `replace_all` 能一起生效；`replace` 支持 `through` 覆盖一段连续的块；读取和编辑结果会列出自上次查看后被他人修改的块；有人在块首输入时块 ID 保持不变。冒号后不加空格的 `:::warning` 也能识别为提示框，`insertPicture` 接受 `/assets/a.png` 这类站内图片地址，文本图表在无界面环境中也能正确净化。

- The Markdown document assistant now knows the editor's blocks beyond plain Markdown: callouts, collapsible blocks, highlight blocks, definition lists, formulas and footnotes are listed with their syntax, and agents use them where the content calls for them. Flowcharts and mind maps can be written by headless agents without a renderer; editors draw a missing preview when they show the figure.

  Markdown 文档助手现在了解编辑器在普通 Markdown 之外的块：提示框、折叠块、高亮块、定义列表、公式和脚注都附带写法说明，Agent 会按内容选用。没有渲染器的无头 Agent 也能写入流程图和思维导图，编辑器显示时会现场画出缺少的预览图。

## 0.0.3

### Patch Changes

- Update DOMPurify to 3.4.17, which fixes published sanitizer bypasses.

  将 DOMPurify 升级到 3.4.17，修复已公开的净化绕过问题。

- Ship the command and AI capability typings that were missing from the published declarations, so `editor.commands` type-checks the HTML sandbox commands and the Block Editor footnote, math, code, attachment, web card and definition commands without extra setup.

  补上已发布类型声明中缺失的命令与 AI 能力类型，`editor.commands` 调用 HTML 沙箱命令，以及 Block Editor 的脚注、公式、代码、附件、网页卡片和定义命令时，不再需要额外声明。

## 0.0.2

### Patch Changes

- Mermaid previews reuse their rendered output for the same source and font, so switching views or remounting a document no longer lays the diagrams out again.

  Mermaid 预览按相同源码与字体复用已渲染的结果，切换视图或重新挂载文档时不再重新排版图表。

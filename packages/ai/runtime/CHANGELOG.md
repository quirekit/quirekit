# @quirekit/ai-runtime

## 0.1.0

### Patch Changes

- Agents edit Markdown documents more reliably: every operation of a `document_edit` call resolves against the blocks the model read, so a block can be replaced and then appended to or inserted after in the same call, and several `replace_all` operations apply together; `replace` takes `through` to overwrite a range of blocks; reads and edit results name the blocks others changed since the model last saw the document; a block keeps its id when someone types at its start. Containers written as `:::warning` without a space are recognized, `insertPicture` accepts site-relative image addresses such as `/assets/a.png`, and text diagrams sanitize correctly in headless hosts.

  智能体编辑 Markdown 文档更可靠：`document_edit` 一次调用中的所有操作都按模型读到的块解析，同一调用里可以先替换某块再追加或在其后插入，多个 `replace_all` 能一起生效；`replace` 支持 `through` 覆盖一段连续的块；读取和编辑结果会列出自上次查看后被他人修改的块；有人在块首输入时块 ID 保持不变。冒号后不加空格的 `:::warning` 也能识别为提示框，`insertPicture` 接受 `/assets/a.png` 这类站内图片地址，文本图表在无界面环境中也能正确净化。

- Later operations of a `document_edit` call find a block at its new text when an earlier operation replaced text at the block's start or end, so chained `replace_all` and `replace_text` operations on the same block apply together.

  `document_edit` 一次调用中，前面的操作替换了块开头或结尾的文字时，后面的操作仍能在新文字上找到这个块，同一块上连续的 `replace_all` 与 `replace_text` 可以一起生效。

- The AI editing instructions explain how to add table rows by appending a line to the table block, and how to write a `|` inside a table cell so the row keeps its cells.

  AI 编辑说明补充了用法：向表格块追加一行即可添加表格行；单元格里的 `|` 要写成 `\|`，表格行的单元格才不会被拆开。

- The Markdown document assistant now knows the editor's blocks beyond plain Markdown: callouts, collapsible blocks, highlight blocks, definition lists, formulas and footnotes are listed with their syntax, and agents use them where the content calls for them. Flowcharts and mind maps can be written by headless agents without a renderer; editors draw a missing preview when they show the figure.

  Markdown 文档助手现在了解编辑器在普通 Markdown 之外的块：提示框、折叠块、高亮块、定义列表、公式和脚注都附带写法说明，Agent 会按内容选用。没有渲染器的无头 Agent 也能写入流程图和思维导图，编辑器显示时会现场画出缺少的预览图。

- The Markdown document SDK (`createQuireAiSourceDocumentSdk`, and `createMsfeDocumentSdk` built on it) accepts two new options: `skills` serves `skill_read` from a skill library, and `tools` serves host tools after the core tools for state outside the document. Without them the tools the model sees are unchanged.

  Markdown 文档 SDK（`createQuireAiSourceDocumentSdk`，以及基于它的 `createMsfeDocumentSdk`）新增两个选项：`skills` 接入技能库并提供 `skill_read`，`tools` 在核心工具之后提供宿主工具，用于文档之外的状态。不传时模型看到的工具不变。

- Queue follow-up messages with their original document selections, take them back into the draft, and resume the queue after a stopped or failed turn. Adjacent completed reasoning and read steps share an expandable summary. Long change reviews show the first three changes with the remaining entries one click away. Releasing a queued request preserves the active request's document preview.

  生成时可将后续消息连同当前选区排队发送，支持取回草稿，并在停止或失败后手动恢复队列。连续完成的思考和读取步骤合并为可展开的摘要。较长的审阅先显示前三处修改，其余修改可展开查看。撤回排队请求时保留当前请求的文档内预览。

- Show the selected passage above the chat composer and keep its quote with the sent or queued question. Removing the quote leaves the editor selection available for an explicit question through a request-bound selection read.

  在聊天输入框上方显示选区引用，并为已发送或排队的问题保留原文摘录。移除引用后，用户仍可明确询问所选内容，助手按该请求绑定的选区读取原文。

- Agent commands can declare the host ports they need with `requires`, and the AI core offers them only when the host provides those ports. Flowchart and mind map commands require their renderers, so headless hosts without a renderer no longer offer commands that always fail; agents draw those figures as Mermaid there.

  智能体命令可以用 `requires` 声明所需的宿主端口，宿主提供了这些端口时 AI 核心才会提供该命令。流程图与思维导图命令需要各自的渲染器，没有渲染器的无界面宿主不再提供注定失败的命令，智能体在那里改用 Mermaid 画这些图。

- Expose document reading and reviewed text replacement to native block editors through the shared document SDK.

  通过共享文档 SDK 为原生块编辑器提供文档读取与预览确认后替换文字的能力。

## 0.0.3

## 0.0.2

### Patch Changes

- Preserve zero numbering starts through LitAST, DOCX parsing and regeneration, Classic commands, previews and AI format values. Keep instance and replacement-level starts distinct, restore pending main-body sequence identities through validated revision preservation, and keep accepted range-format no-ops from being retried per paragraph. Pending style-bound or auxiliary-story numbering remains outside this preservation path.

  打通 LitAST、DOCX 解析与再生成、Classic 命令、预览及 AI 格式值的零起点，分别保留实例和完整层级的起点；通过校验后的修订保留数据恢复待审正文序列身份，并防止成功无变化的范围格式被拆成逐段重试。该保留路径尚不支持编号样式消费者或辅助 Story 的待审编号。

# @quirekit/ai-chat-react

## 0.5.4

### Patch Changes

- The AI chat title bar accepts the assistant's portrait: the `avatar` slot in Vue, the `avatar` prop in React.

  AI 对话面板的标题前可以放助手头像：Vue 用 `avatar` 插槽，React 用 `avatar` 属性。

- The AI chat title bar reads `--qk-ai-chat-header-padding-block`, so a host can line it up with the document title beside it.

  AI 对话面板的标题栏支持用 `--qk-ai-chat-header-padding-block` 调整上下内边距，便于和旁边的文件标题对齐。

- Add `modelSelection: false` to hide the model picker in the composer when the host chooses models in its own settings.

  新增 `modelSelection: false`：宿主自己在设置里选模型时，输入框旁边不再显示模型选择。

- Add `openProcess` to keep the steps of an answer open while it is being written, and keep following fast reasoning text instead of stopping after the first lines.

  新增 `openProcess`：回答还在写的时候展开每一步，写完自动收起。思考内容来得快时也会一直跟到最新一行。

- AI chat `headerActions` accept `pinned: true`, which keeps an action on the title bar as an icon button instead of in the menu.

  AI 对话面板的 `headerActions` 支持 `pinned: true`，让操作以图标按钮留在标题栏，不收进菜单。

- Embedded editors can show the host's own commands in their File menu: `embedded.fileItems` supplies the entries and `embedded.onFileSelect` receives the choice, so a page needs only one menu. The Vue PDF editor and the OFD editor accept `readOnly` for viewing only, the spreadsheet accepts `formulaBar: false`, and the AI chat accepts `startView: "composer"` to show only the message box before the first message.

  嵌入的编辑器可以在“文件”菜单里显示宿主自己的命令：`embedded.fileItems` 提供菜单项，`embedded.onFileSelect` 接收选择，页面只需一个菜单。Vue 版 PDF 编辑器和 OFD 编辑器支持 `readOnly`，只供查看；表格支持 `formulaBar: false`；AI 对话支持 `startView: "composer"`，第一条消息之前只显示输入框。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- The AI chat can show an application's own tools and errors. `tools` gives each tool a name and an icon, `progress` on a trace shows how far it has come, and an error's `userMessage` appears under the answer that failed. The message of any other error stays hidden.

  AI 对话可以显示应用自己的工具和错误。`tools` 写明每个工具的名称和图标，执行记录里的 `progress` 显示进度，错误里的 `userMessage` 显示在失败的回答下面。其他错误的内容仍不显示。

## 0.5.0

### Patch Changes

- React hosts can send a question to the current document assistant from a workspace action. Closing the panel or switching documents invalidates the previous callback.

  React 宿主可通过工作区操作向当前文档助手提问。关闭面板或切换文档后，原回调将失效。

- Open a file from a chat message, branch from a completed answer, or restore an interrupted request to the React draft with its original files and document mentions. Vue and React share the same recovery rules. Choosing another model leaves the draft ready to review before sending.

  React 助手可从消息预览文件、从已完成的回答分出新对话，或将中断的请求连同附件和文档引用恢复为草稿。Vue 与 React 共用恢复规则，换模型后仍可先检查草稿再发送。

- Vue and React now queue follow-ups with the same selection quotes, file names and draft recovery controls. A late steer response cannot queue a newer draft. In React, Escape in a desktop menu leaves the current answer running, and hosts can render structured answers with `renderDetail`.

  Vue 和 React 的待发送队列现在都会显示选区引用、文件名，支持取回草稿。插话响应延迟时，新的草稿不会被误发。React 桌面菜单中的 Esc 不再中断当前回答，宿主也可通过 `renderDetail` 展示结构化回答。

- React now presents the document actions offered by the connected editor after an assistant edit. Both views use the same comparison controls, design choices, export, follow-up drafts and restore confirmation. Closing a comparison discards any preview still loading.

  React 现在会在助手修改文档后展示编辑器提供的操作。两端共用修改对比、设计选择、导出、追问草稿和恢复确认逻辑。关闭对比后，仍在加载的预览不会重新打开。

- Both chat views now share the document review display, inline replacements, format summaries, object previews, location actions and follow-up drafts. The document confirms each decision, and raw diagnostic views require explicit opt-in.

  两端对话共用文档审阅展示逻辑，支持行内替换、格式摘要、对象预览、定位和重新修改草稿。审阅结果由文档确认，只有显式开启诊断时才显示原始差异。

- Desktop assistants share keyboard and pointer resizing, including cancellation and per-layout width preferences. React also uses the same welcome tasks, template proportions and expanded template descriptions as Vue.

  桌面助手共用键盘与拖拽调整宽度的逻辑，支持取消拖拽并为不同布局分别记住宽度。React 与 Vue 也共用欢迎任务、模板比例和展开后的模板说明。

- The assistant panel shows less noise and explains more. Compactions leave a marker that opens to the summary, the requests and the plan kept, with sizes before and after. Thinking, reading and editing steps share one line with their total time, while failed steps stay visible. Inserting a section counts as one change instead of also listing every renumbered section. A review that closed without a decision says whether its edits were written and what to do next. The header keeps the title, a new conversation and one menu; files, answer preferences, and context and usage have their own dialogs.

  AI 助手面板更简洁，也把结果说得更清楚。压缩后会留下标记，展开可看摘要、保留的原话和计划，并显示压缩前后大小。思考、读取和修改合并成一行并显示总用时，失败的步骤仍单独显示。新增一节只算一处修改，不再把后面重新编号的节也算进去。未经决定就关闭的审阅会说明修改有没有写入、接下来怎么做。顶栏只留标题、新对话和一个菜单，对话资料、回答偏好、上下文与用量各有自己的对话框。

- React conversations now show the same task plan, individual request usage, elapsed work and context summaries as Vue. You can adjust live steps, resume an unfinished step and inspect retained requests without leaving the conversation.

  React 对话与 Vue 共用任务计划、逐次请求用量、执行耗时和上下文摘要。可以在对话中调整进行中的步骤、单独续做未完成的步骤，也可以查看压缩后保留的请求原文。

- Open conversation files, context usage and answer preferences from the React assistant. Both workspaces share the same local file preview navigation, available actions, per-model counters, compaction controls and preference storage scope. Document tools load when opened.

  React 助手的菜单支持对话资料、上下文与用量、回答偏好。两端共用本地附件预览翻页、可用操作、模型用量统计、上下文压缩和偏好存储范围。React 的工具弹窗在打开时加载。

- React now reads assistant replies as streaming Markdown and keeps code blocks collapsible. Vue and React share the same selection quotes, document links and attachment read records. A citation opens the cited section, while a request to review unread sections returns to the draft.

  React 助手用流式 Markdown 展示回复，代码块可以折叠。Vue 与 React 共用选区引用、文档位置链接和附件读取记录。点击引用可打开对应片段，继续核对未读部分会先把请求放回草稿。

- The AI asks before it accepts or rejects tracked changes in revision editing, and the review card says which: accept or reject, whose and what. Pictures, formulas, fields and note references inserted or deleted pending review show so in the document the AI reads, as text does, and a command on an object already deleted pending review says it awaits the user's decision.

  修订编辑模式下，AI 接受或拒绝修订前先请求批准，预览卡写明接受还是拒绝、是谁的、是哪种修订。待插入、待删除的图片、公式、域、脚注号在 AI 读到的文档里和文字一样带修订标记；命令打到已经待删的对象上时，提示已经待审、需要用户决定。

- The AI model menu now keeps focus in model search as you browse with arrow keys. Enter waits for text composition to finish. Escape returns to settings before closing the menu.

  AI 模型菜单支持在搜索框中用方向键浏览选项。输入法选词时按回车不会误切模型。按 Esc 先返回设置，再按一次关闭菜单。

- Browse and search the current document's conversations from a compact switcher or a persistent sidebar in React. Both workspaces share history grouping, title editing, pinning and confirmed removal. Replacing a document or conversation store detaches the previous React request sender. The presentation assistant uses the shared theme and respects custom host colors.

  React 工作区可在标题菜单或常驻侧栏中浏览和搜索当前文档的对话。两端共用历史分组、重命名、置顶与删除确认规则。切换文档或会话库后，旧的 React 请求入口失效。演示文稿助手采用公共主题，并保留宿主的自定义配色。

- Keep conversations and drafts intact when moving between a phone overlay and a desktop pane. Phone chat follows the visible viewport and restores keyboard focus when closed.

  在手机浮层与桌面侧栏间切换时保留会话和草稿。手机上的聊天窗口跟随可见区域调整，关闭后恢复键盘焦点。

- Keep the React model settings and Classic skill library open when launched from the assistant’s More menu, including after connecting a model.

  React 助手从更多菜单打开模型设置和 Classic 技能库时会等菜单归还焦点，连接模型后也可以正常管理设置和技能。

- PDF and OFD hosts can use the same cancellable choice between local recognition and a configured vision model in Vue and React. Switching documents also closes a pending choice.

  PDF 和 OFD 可以在 Vue 与 React 中共用识别方式选择，支持选择本机识别或已配置的视觉模型。切换文档会关闭尚未确认的选择。

- Keep office menus inside their editor and use the same icon registry in embedded workspaces and dialogs. Flowchart alignment now closes when the selection or document changes, so a pending command cannot move different shapes.

  办公菜单挂载到各自编辑器内，嵌入工作区和弹窗使用相同的图标库。流程图选区或文档变化时关闭对齐面板，防止误改其他图形。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- Editors can reuse the workspace translator, graph editing dialog and assistant controls. The React workspace retains a conversation when its panel is hidden and keeps document actions available after the first message.

  编辑器可以复用工作区翻译、图形编辑对话框和助手控件。React 工作区收起助手时保留会话，发送第一条消息后仍能使用文档操作。

- Use the Markdown assistant in React with the same document actions and provider settings as Vue. The React and framework-neutral entry points load independently of Vue.

  Markdown 助手提供独立的 React 入口，与 Vue 共用文档操作和服务设置。React 入口和无框架入口均可独立于 Vue 加载。

- Use the same shape previews, color menu focus behavior and model settings in both editors. React Classic now supports reopening, editing and removing phonetic guides and East Asian text layouts, plus table styles, border settings and AutoFit. Markdown version dialogs report busy state consistently.

  两端共用形状预览、颜色菜单焦点处理和模型设置。React Classic 支持回填、编辑及移除拼音指南与中文排版，补齐表格样式、边框设置和自动调整。Markdown 版本对话框同步显示忙碌状态。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- React editors can connect a document to the assistant with the same model settings, permissions, attachments and conversation lifecycle as Vue. Choosing a suggested task now keeps text and references already in the draft, including tasks that select a skill.

  React 编辑器可以把当前文档接入助手，和 Vue 共用模型设置、权限、附件及会话管理。选择常用任务会保留草稿中的文字和引用，带技能的任务也一样。

- Vue and React now apply the same editing rules for read-only search, comments, authorization, document fields, page orientation, diagram playback and Markdown insertion. OFD indent controls work in React. Both hosts share guards for PDF text movement, slide history and transitions, worksheet visibility, pivot fields and print settings. Existing imports and plugin entry points remain available.

  Vue 和 React 统一了只读查找、评论、授权、文档域、页面方向、流程图播放和 Markdown 插入规则。修复 React 版 OFD 缩进按钮不生效的问题。两端共用 PDF 文字移动、幻灯片历史与切换、工作表可见性、透视表字段和打印设置的操作条件。保留原有导入路径与插件入口。

- Mark rectangles or frames as export regions to download one ZIP with a full-page PNG and a separate PNG for each region. Pages without regions still export as a single PNG. Whiteboard controls now follow the selection, text stays in place when editing starts, and asset creation and removal show a preview. AI drafts stay in the conversation for review, with page images matched to the draft and fewer duplicate error messages.

  将矩形或分区框设为导出分区，即可一次下载包含整页总览和各分区独立 PNG 的 ZIP。未设置分区的页面仍导出一张 PNG。白板工具栏跟随选区，双击编辑时文字保持原位，创建和删除素材时可核对缩略图。AI 草稿在对应回复中审阅，查看画面时匹配草稿页面，并减少重复的错误提示。

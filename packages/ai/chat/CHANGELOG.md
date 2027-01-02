# @quirekit/ai-chat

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

- Line the start page of a wide side assistant up with its message box.

  AI 面板较宽时，起始页的标题和建议与输入框对齐。

- Embedded editors can show the host's own commands in their File menu: `embedded.fileItems` supplies the entries and `embedded.onFileSelect` receives the choice, so a page needs only one menu. The Vue PDF editor and the OFD editor accept `readOnly` for viewing only, the spreadsheet accepts `formulaBar: false`, and the AI chat accepts `startView: "composer"` to show only the message box before the first message.

  嵌入的编辑器可以在“文件”菜单里显示宿主自己的命令：`embedded.fileItems` 提供菜单项，`embedded.onFileSelect` 接收选择，页面只需一个菜单。Vue 版 PDF 编辑器和 OFD 编辑器支持 `readOnly`，只供查看；表格支持 `formulaBar: false`；AI 对话支持 `startView: "composer"`，第一条消息之前只显示输入框。

## 0.5.3

## 0.5.2

### Patch Changes

- Keep the progress summary of a finished host tool beside its name, so repeated steps such as reading several files can be told apart without opening each one.

  宿主自有工具做完后，说明文字会留在名称旁边。连续读取几份文件时，不用逐条展开就能看出每一步读的是哪份。

## 0.5.1

### Patch Changes

- The AI chat can show an application's own tools and errors. `tools` gives each tool a name and an icon, `progress` on a trace shows how far it has come, and an error's `userMessage` appears under the answer that failed. The message of any other error stays hidden.

  AI 对话可以显示应用自己的工具和错误。`tools` 写明每个工具的名称和图标，执行记录里的 `progress` 显示进度，错误里的 `userMessage` 显示在失败的回答下面。其他错误的内容仍不显示。

- The PDF and OFD editors and the AI chat now start on a Vite dev server without extra configuration. Their workers ship with every dependency included, so `optimizeDeps.exclude` entries for these packages can be removed.

  PDF、OFD 编辑器和 AI 对话在 Vite 开发服务器上不再需要额外配置。工作线程随包带上全部依赖，可以删除为这些包添加的 `optimizeDeps.exclude`。

- The comment and revision panel beside the paper now stays open with the AI assistant and keeps its filters, selection and drafts when the assistant opens or closes. It is always 340 pixels wide; when the window is too narrow the workspace scrolls sideways, and choosing an item brings the panel into view. The narrow-window marker strip is removed. The outline can be resized by dragging its edge or with the arrow keys, double-click restores the default width, and the chosen width is remembered.

  纸张旁的批注与修订面板现在可以和 AI 助手同时打开，开关助手不会改变它的筛选、选中项和草稿。面板固定 340 像素宽，窗口不够宽时工作区横向滚动，点选条目会把面板滚入视野；窄窗口下的标记条已移除。大纲可以拖动边缘或用方向键调整宽度，双击恢复默认，所选宽度会被记住。

## 0.5.0

### Patch Changes

- Open a file from a chat message, branch from a completed answer, or restore an interrupted request to the React draft with its original files and document mentions. Vue and React share the same recovery rules. Choosing another model leaves the draft ready to review before sending.

  React 助手可从消息预览文件、从已完成的回答分出新对话，或将中断的请求连同附件和文档引用恢复为草稿。Vue 与 React 共用恢复规则，换模型后仍可先检查草稿再发送。

- Long conversations are compacted at a usable context of 400,000 tokens by default instead of the model's full window, or at a model's lower price tier when it has one. The limit can be chosen per model. Besides the summary, a compaction keeps earlier requests in the person's own words and the plan of an unfinished task. Compactions report their progress and sizes, and one started by the person can be stopped while the next request waits in the queue.

  长对话默认在可用上下文达到 400K tokens 时压缩，不再等到接近模型上限；按长度分档计价的模型以低价档为准，也可以按模型调整。压缩除摘要外，还会保留较早的用户原话和未完成任务的计划。压缩过程会报告进度和前后大小，手动压缩可以停止，期间可以排队下一条请求。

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

- Reviews of assistant edits list a section it inserted, together with the empty paragraph that comes with it; before, such a section could be missing from the card. A compaction marker opens to your own words and the plan first, then a summary in your language without internal paragraph ids. Starting a compaction scrolls to its progress. While the assistant waits for your answer it says so, step titles are no longer cut short by a long status, and links to edited places always have a readable label.

  审阅 AI 的修改时，会列出它新增的一节，随节带来的空段落并入同一处；此前这一节可能不出现在卡片里。展开压缩标记，先看到你的原话和计划，再看到用你的语言写的摘要，不再出现内部段落编号。开始压缩时会滚到进度处。AI 等你回答时会明说，步骤标题不再被较长的状态挤短，修改位置的链接都有可读的名称。

- Open conversation files, context usage and answer preferences from the React assistant. Both workspaces share the same local file preview navigation, available actions, per-model counters, compaction controls and preference storage scope. Document tools load when opened.

  React 助手的菜单支持对话资料、上下文与用量、回答偏好。两端共用本地附件预览翻页、可用操作、模型用量统计、上下文压缩和偏好存储范围。React 的工具弹窗在打开时加载。

- React now reads assistant replies as streaming Markdown and keeps code blocks collapsible. Vue and React share the same selection quotes, document links and attachment read records. A citation opens the cited section, while a request to review unread sections returns to the draft.

  React 助手用流式 Markdown 展示回复，代码块可以折叠。Vue 与 React 共用选区引用、文档位置链接和附件读取记录。点击引用可打开对应片段，继续核对未读部分会先把请求放回草稿。

- The AI asks before it accepts or rejects tracked changes in revision editing, and the review card says which: accept or reject, whose and what. Pictures, formulas, fields and note references inserted or deleted pending review show so in the document the AI reads, as text does, and a command on an object already deleted pending review says it awaits the user's decision.

  修订编辑模式下，AI 接受或拒绝修订前先请求批准，预览卡写明接受还是拒绝、是谁的、是哪种修订。待插入、待删除的图片、公式、域、脚注号在 AI 读到的文档里和文字一样带修订标记；命令打到已经待删的对象上时，提示已经待审、需要用户决定。

- The AI model menu now keeps focus in model search as you browse with arrow keys. Enter waits for text composition to finish. Escape returns to settings before closing the menu.

  AI 模型菜单支持在搜索框中用方向键浏览选项。输入法选词时按回车不会误切模型。按 Esc 先返回设置，再按一次关闭菜单。

- The AI review card now lists a tracked request's changes as the review panel does, with the same entries, text and places, naming table rows and columns it adds or removes. A direct edit that adds or removes table rows or columns no longer shows the cells that stayed as changed.

  AI 审阅卡片现在按审阅栏列出这次请求的修订：条数、文字、位置都一致，增删的表格行列会写明。直接编辑增删表格行列时，留着的单元格不再被写成修改或删除。

- The assistant now knows what became of its edits: accepted, rejected, decided one by one, undone or redone. The next request tells it what changed, and compaction summaries state the final result instead of calling settled edits pending. Review cards follow undo and redo. The assistant can also look at pages that were never scrolled into view, with either render backend.

  AI 现在知道自己的修改最后怎么样了：接受、拒绝、逐条处理、撤销还是重做。下一次请求会告诉它有哪些变化，压缩摘要也按最终结果写，不再把处理过的修改说成待审阅。审阅卡会随撤销和重做更新。没有滚动到的页面，AI 也能直接查看，两种渲染方式都支持。

- Browse and search the current document's conversations from a compact switcher or a persistent sidebar in React. Both workspaces share history grouping, title editing, pinning and confirmed removal. Replacing a document or conversation store detaches the previous React request sender. The presentation assistant uses the shared theme and respects custom host colors.

  React 工作区可在标题菜单或常驻侧栏中浏览和搜索当前文档的对话。两端共用历史分组、重命名、置顶与删除确认规则。切换文档或会话库后，旧的 React 请求入口失效。演示文稿助手采用公共主题，并保留宿主的自定义配色。

- Document actions submitted while local history is opening now wait for the conversation to become ready. The first request can start immediately after restoration without losing a draft or silently failing to queue.

  文档助手在恢复本地历史时会等待会话就绪再发送首条操作，避免覆盖草稿或漏掉首次点击的摘要和润色请求。

- Keep conversations and drafts intact when moving between a phone overlay and a desktop pane. Phone chat follows the visible viewport and restores keyboard focus when closed.

  在手机浮层与桌面侧栏间切换时保留会话和草稿。手机上的聊天窗口跟随可见区域调整，关闭后恢复键盘焦点。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- React editors can connect a document to the assistant with the same model settings, permissions, attachments and conversation lifecycle as Vue. Choosing a suggested task now keeps text and references already in the draft, including tasks that select a skill.

  React 编辑器可以把当前文档接入助手，和 Vue 共用模型设置、权限、附件及会话管理。选择常用任务会保留草稿中的文字和引用，带技能的任务也一样。

- Vue and React now apply the same editing rules for read-only search, comments, authorization, document fields, page orientation, diagram playback and Markdown insertion. OFD indent controls work in React. Both hosts share guards for PDF text movement, slide history and transitions, worksheet visibility, pivot fields and print settings. Existing imports and plugin entry points remain available.

  Vue 和 React 统一了只读查找、评论、授权、文档域、页面方向、流程图播放和 Markdown 插入规则。修复 React 版 OFD 缩进按钮不生效的问题。两端共用 PDF 文字移动、幻灯片历史与切换、工作表可见性、透视表字段和打印设置的操作条件。保留原有导入路径与插件入口。

- Mark rectangles or frames as export regions to download one ZIP with a full-page PNG and a separate PNG for each region. Pages without regions still export as a single PNG. Whiteboard controls now follow the selection, text stays in place when editing starts, and asset creation and removal show a preview. AI drafts stay in the conversation for review, with page images matched to the draft and fewer duplicate error messages.

  将矩形或分区框设为导出分区，即可一次下载包含整页总览和各分区独立 PNG 的 ZIP。未设置分区的页面仍导出一张 PNG。白板工具栏跟随选区，双击编辑时文字保持原位，创建和删除素材时可核对缩略图。AI 草稿在对应回复中审阅，查看画面时匹配草稿页面，并减少重复的错误提示。

## 0.4.0

### Patch Changes

- Document assistants now skip redundant summaries, reuse matching request prefixes when possible and refresh document context when a tool sequence continues after compaction. Use `/compact` with an optional focus to preserve important decisions. The chat panel shows estimated context use after compaction and separates automatic summary costs in task usage.

  文档助手会跳过重复摘要，在条件合适时复用请求前缀，并在压缩后继续调用工具时刷新文档上下文。可用 `/compact` 指定需要保留的重点。聊天面板会显示压缩后的上下文估算值，并在本次用量中单列自动摘要开销。

- Document assistants can pause for answers, show plan and helper progress, and read selected sections of locally extracted reference files. Users can preview and reuse files and recover them with queued or failed prompts. Supported editors offer page-level reads and optional visual checks, including PowerPoint click states. Opening conversation history respects saved approval settings.

  文档助手可通过问题卡收集答案并继续原任务，展示计划和子任务进度，按需读取本地提取的参考资料。用户可预览、再次引用文件，取回排队或失败的请求时也能恢复附件。支持的编辑器可按页读取和按需查看页面图像，演示文稿可检查指定点击后的画面。打开历史会话时会保留已保存的授权选择。

- Expand Task usage below an assistant reply to see request times, input and output tokens, cache hits, reasoning, tools and retries. The presentation assistant groups independent reads when possible and shortens repeated parameter descriptions. Direct DeepSeek Flash and Pro connections respect explicit off and maximum thinking settings.

  展开助手回复下的“本次用量”，可查看每次请求的耗时、输入输出、缓存命中、思考用量、工具调用和重试。演示文稿助手会尽量在同一轮读取互不依赖的资料，合并重复的参数说明。直连 DeepSeek Flash 和 Pro 时，关闭思考和最高思考档位按所选设置发送。

- Use @ in the assistant to pick and revisit a page, paragraph, slide object or worksheet range. In presentations, compare slide changes, choose from rendered design samples and download a copy. In Classic, inspect a text excerpt around a direct edit. The latest eligible Classic or presentation edit can be restored while its document is unchanged. In a saved conversation with branching support you can also resume from before that edit and keep the original conversation.

  在助手中输入 @ 可选择并跳转到页面、段落、幻灯片对象或工作表区域。演示文稿支持对比页面修改、选择设计样张和下载副本，Classic 支持查看直接编辑前后的文字节选。文档未被继续编辑时，可恢复最近一次符合条件的 Classic 或演示文稿修改。已保存且支持分支的对话还可从修改前继续，原对话会保留。

- Document assistants now open the latest streaming reasoning block and collapse it when reasoning ends. You can scroll back or collapse the block while it streams and reopen it later. Narrower default sidebars leave more room for the document, and the presentation editor remembers manual resizing separately for each layout.

  文档助手会自动展开最新一段思考，思考结束后收起。生成时可向上回看或手动收起，结束后仍可重新展开。默认侧栏更窄，为文档留出更多空间，演示编辑器会按布局分别保留手动调整的宽度。

- Follow up on previously attached documents in the same conversation, search for passages, read selected sections together and calculate numeric summaries locally. Vision models can inspect requested reference pages in supported editors. Hosts can configure file limits, model-specific image handling, parsers, OCR and search ranking.

  同一对话可以继续引用已添加的文档，检索片段、批量读取指定部分，并在本地汇总表格数值。支持看图的模型可在相应编辑器中按需查看附件页面。宿主可配置文件限制、不同模型的图片处理方式、解析器、文字识别和检索排序。

- Resume interrupted document tasks from a reviewable draft, adjust live plans, stop individual helpers and inspect file reads and model usage. Conversation files can be reused or reparsed, with opt-in retention of originals and local preferences. The editor integrations offer native delivery actions, guarded history for Classic and presentations, and direct insertion of original pictures into slides.

  中断后可先核对续做草稿，执行中可调整计划、停止单个子任务，并查看附件读取范围和模型用量。会话资料可复用、重新解析，原件和偏好可按需保存在本机。各编辑器按自身能力提供保存或下载操作，Classic 与演示文稿支持核对版本后回退连续修改，演示文稿还可直接插入聊天原图。

- Sent chat messages now show images and files above the text. The new `wrap` layout in Vue and React shows a single image at its original aspect ratio and wraps multiple attachments in selection order. Draft attachments stay in a single row.

  聊天消息发出后，图片和文件显示在正文上方。Vue 和 React 附件组件新增 `wrap` 布局，单图按原比例完整展示，多个附件按选择顺序自动换行。草稿附件仍保留在一行。

- Vue and React buttons now support rich content such as thumbnails and multi-line summaries with native keyboard activation and visible focus. Editor controls use shared sizing, theme and label styles. Narrow screens keep document settings and chat actions within reach, and dialogs inherit the active editor’s appearance.

  Vue 和 React 按钮现在可以直接承载缩略图和多行摘要，保留键盘操作和可见焦点。编辑器控件统一使用共享的尺寸、主题和标签样式。窄屏下文档设置和对话操作更容易触达，弹窗跟随当前编辑器的外观。

- Model settings now open in the editor’s current theme and language. The dialog fits its contents, and long Host addresses wrap below the provider name and actions on narrow screens.

  模型设置跟随编辑器当前的主题和语言，弹窗高度随内容调整。窄屏下 Host 地址在服务名称和操作按钮下方换行，编辑与删除按钮始终可见。

- Block and Markdown now group file formats under Import and Export. Collapsed outlines open from the document edge, and configured assistants open from the top of the right rail. Block adds an optional assistant that reads selected text and supports reviewed, undoable edits. PDF summaries and selection suggestions live in chat, with proofreading and translation under Review. Classic temporarily stops importing PDFs and keeps both PDF exports and printing.

  Block 和 Markdown 将文件格式放入“导入”和“导出”子菜单。收起目录后可从文档侧边重新展开，已配置的 AI 助手统一从右侧栏顶部打开。Block 新增可选助手，支持读取选文、审批修改和撤销。PDF 的全文摘要与选文建议移入助手，校对和翻译放在“审阅”中。Classic 暂停导入 PDF，保留两种 PDF 导出和打印。

- Editor toolbars, context menus and embedded workspaces now use consistent names and icons for common actions. Touch menus keep file details and explain unavailable actions. Markdown supports arrow-key navigation through the style selector, Classic keeps the return action available in narrow review previews, and cutting selected OFD text removes the selection and supports undo.

  编辑器的工具栏、右键菜单和嵌入工作区统一了常用操作的名称与图标。触控菜单保留文件信息并说明不可用原因。Markdown 可用方向键在文字样式与相邻按钮间移动，Classic 窄屏只读预览可直接返回审阅，OFD 剪切正文选区后会移除原文并支持撤销。

- Editor workspaces use thin borders on persistent toolbars and theme their native scrollbars. Panel close icons line up with the content edge. Classic uses a narrower style field and tighter outline spacing. Block menus align search, shortcuts and commands, keep the full palette visible and place the color confirmation beside Back.

  编辑器的常驻工具栏使用细边框，原生滚动条跟随主题，侧栏关闭图标与内容边缘对齐。Classic 收窄段落样式框并缩小大纲标题间距。块菜单对齐搜索、快捷操作和命令图标，色板完整展开，精确选色的确认操作移到返回按钮同一行。

- The Classic insert catalog and the AI model picker now use the shared search input. Composing text keeps the current results in place, and arrows and Enter select candidates without activating commands. Opening the model list directly focuses search, and Escape returns to the previous menu.

  Classic 插入面板与 AI 模型选择器统一使用组件库搜索框。输入法组字时保留当前结果，方向键和回车供选词使用，避免误执行命令。直接打开模型列表时焦点落在搜索框，按 Esc 返回上一级菜单。

- On phones, AI conversations fill the visible screen and keep the composer above the keyboard. Return to the document to check a reference, then reopen the conversation with your draft and reading position intact. Responsive panels can stay open across orientation changes, and hidden Vue and React message lists preserve their reading position.

  手机上的 AI 对话占满可见屏幕，输入框跟随软键盘上沿。返回文档核对引用后，再打开对话可以接着阅读和编辑草稿。支持响应式布局的面板可以在旋转屏幕时保持打开，Vue 和 React 的消息列表在隐藏后都能保留阅读位置。

- Open color pickers in a single bottom drawer on phones. The precision editor keeps a labeled path back to the palette. Panels with a title use a left chevron with an accessible name, and dialogs can place navigation before the title.

  手机选色从底部打开，快捷色板与精确选色共用一个面板。精确选色保留“返回快捷颜色”文字。有标题的面板用左折角图标返回并保留辅助名称，弹窗支持在标题前放置导航按钮。

- The presentation assistant can read slide text for summaries, compare four slides per image and zoom in on selected pages of the open deck or an attached PPTX. It reuses unchanged pictures and keeps animation checks separate. Models without image input can still read extracted text. Reattach a reference after reloading to inspect its layout again.

  演示文稿助手可按需读取文字做摘要，将当前稿或附件 PPTX 每四页合成一张总览图，再单看指定页。未变化的画面可复用，动画帧单独检查。纯文字模型仍可读取提取出的文字。重新加载对话后，如需再看参考稿的版式，请重新添加原文件。

- Drag the divider or use the arrow keys to resize the assistant in Classic, Block, Markdown, Sheet, PDF and OFD editors. Each layout keeps its width while the editor stays open. Double-click the divider or press Enter to restore the default.

  Classic、块编辑器、Markdown、表格、PDF 和 OFD 编辑器支持拖动分隔线或使用方向键调整助手宽度。编辑器打开期间，各种布局分别记住手动宽度。双击分隔线或按回车可恢复默认宽度。

- Vue and React theme providers now inherit local token and component overrides across nested scopes and portaled panels. Editors use scoped themes and dedicated control properties for touch menus, Markdown spacing and compact layouts.

  Vue 和 React 的主题提供器支持在嵌套区域和浮层中继承局部主题变量与组件配置。编辑器通过局部主题和组件属性统一设置触屏菜单、Markdown 间距和紧凑布局。

- Select cells in a personally sorted or filtered worksheet and ask the assistant to fill them in the order you see. The preview identifies the original cells. Changing the sort or filter invalidates the pending approval and leaves the workbook unchanged. Workbook SDK hosts can supply a view selection with the visible row order.

  在个人排序或筛选后选中单元格，即可让 AI 助手按屏幕顺序填充。预览标明原表中将修改的单元格。等待批准时更改排序或筛选，旧预览会显示已失效，工作簿保持原样。接入工作簿 SDK 时可提供选区内可见记录的顺序。

- Short, full-height chat lists reserve room beside messages for the jump-to-latest button, keeping links and citations clickable. Docked assistants preserve reading space on short screens and can start the prompt at one row.

  高度受限的聊天列表会在消息旁为“回到最新”按钮留出空间，避免挡住链接和引用。侧栏助手在小屏幕上保留消息阅读空间，提问框可以从一行开始随内容增高。

- Restored theme colors for error messages, keyboard focus rings and selected rows in Vue editors. The PPTX editor now highlights the current color and font schemes with the editor theme. Panels and previews use the shared theme’s borders, shadows and type styles. Signature previews keep their white background in both light and dark mode.

  修复 Vue 编辑器中错误提示、键盘焦点轮廓和选中行的颜色。PPTX 编辑器使用界面主题色标出当前配色方案和字体方案。面板和预览区改用公共主题的边框、阴影和文字样式，签名预览在明暗模式下均保持白底。

## 0.3.3

### Patch Changes

- Expose the shared chat workspace with an answer detail slot and support captured fixed-page reading requests with bounded conversation context.

  开放通用 AI 会话面板的回复详情插槽，并支持固定版式阅读请求捕获原文修订及有限的对话上下文。

- Add an opt-in overview for multi-section page summaries. Each theme links to verified source excerpts, and chat hosts can render structured final answers while keeping their full copyable text.

  支持从多个已核验的页段摘要归纳全文主题，每个主题保留可定位的原文出处。通用对话支持由宿主呈现结构化答复，并保留可复制的完整内容。

- Show each verified PDF summary section and its page citations in the shared AI panel as it becomes available. Keep those sections usable when generation stops or the model request fails, and display the same provider failure categories as other AI requests.

  PDF 摘要的每一段通过核验后，即可在通用 AI 面板阅读并定位原页。停止生成或模型请求失败时，已核验的内容和出处仍可使用。模型失败原因沿用通用 AI 的分类。

## 0.3.2

## 0.3.1

## 0.3.0

### Patch Changes

- Mount a real browser worksheet over the workbook session, keep native cell edits in canonical history, and open and save the supported XLSX cell and formula subset through a shared package writer.

  浏览器工作表接入工作簿会话，格内输入与 AI 修改共用历史。XLSX 支持的单元格和公式通过同一包写出路径完成打开与保存。

- Switch the workbook assistant to the saved model connection in place, keeping the open workbook and the conversation draft.

  保存模型连接后，表格助手原地切换，保留当前工作簿和对话草稿。

- Stage and recalculate successive edits in a local workbook assistant request. Read proposed results during the turn, then review, apply, and undo the combined edit as a single transaction.

  本地工作簿助手可在一轮任务中连续暂存修改并重算。助手能读取候选结果后继续操作，整批改动一次审阅、提交和撤销。

- Open scoped AI fill and data analysis from the worksheet Data ribbon. Review proposed values for empty cells before publishing one undoable edit, and analyze a captured range using native filters and aggregates with a locatable source.

  从工作表数据页发起 AI 填充和选区数据分析。审阅空格的填充值后一次写入并可撤销。分析使用选定范围、原生筛选和聚合，提供可定位的来源。

## 0.2.1

## 0.2.0

### Patch Changes

- The model menu now uses the shared command list: group names are small and muted, rows are compact, the search keeps focus while the arrow keys and Enter move through the models, and favorites are toggled from the first level. In a narrow panel the composer keeps its controls on one line: the permission button shows only its icon and the model button shows only the model name.

  模型菜单改用公共命令列表：分组名更小更淡，行距更紧凑，搜索框保持焦点，用方向键和回车选择模型，常用模型在第一级切换。面板较窄时输入框的控件保持一行：授权按钮只显示图标，模型按钮只显示模型名。

- Rework the model menu. Models are grouped by provider and show their context length and whether they reason; favorites stay on top and Cmd/Ctrl + / switches between them. The thinking level of a reasoning model is chosen in the menu and remembered for that model, and each stored conversation comes back with the model it used.

  模型菜单重做：按服务商分组，标出上下文长度与是否推理；常用模型放在最上面，Cmd/Ctrl + / 在常用模型之间切换。推理模型的思考强度在菜单里选，并按模型记住；保存的对话打开时恢复它用过的模型。

- Hosts can let the document assistant hand independent parts of a large job to helpers that work on the document at the same time, with `maxHelpers` from 2 to 4; each helper is its own conversation with the same model and document request, and the chat shows the call as working on parts in parallel. The presentation assistant keeps them off for now, because the model service it was measured with serves one request of an account at a time. Slides added after the same slide in one edit now keep the order they were written in.

  宿主可以用 `maxHelpers`（2–4）让文档助手把大任务里彼此独立的部分交给几位助手同时完成；每位助手是一条独立对话，使用同一个模型和同一个文档请求，聊天面板显示为“分组同时处理”。演示文稿助手暂不开启，因为实测所用的模型服务对同一账号一次只处理一个请求。同一次编辑里在同一页后连续加页，现在按书写顺序排列。

- AI settings are rebuilt around providers. A settings dialog lists each provider on one line with its mark and status; a provider is added by picking it from a list with logos, signing in where the provider allows it or pasting a key, and its address, protocol and models sit under collapsed custom settings. A QuireKit AI Host is added the same way. Each provider saves on its own and the application reconnects once when the dialog closes. Provider plugins can carry a `logo`, and `QuireSelect` gains a `leading` slot for an icon before the value. The model menu becomes two levels: it shows the model and thinking level, and opens a searchable model list or the levels in place.

  AI 设置改为按服务商组织：设置弹窗里每个服务商一行，显示标志和状态；添加时从带标志的列表选择服务商，可登录的直接登录，否则填写密钥，接口地址、类型和模型收在“自定义设置”里；QuireKit AI Host 也用同样方式添加。每个服务商单独保存，关闭弹窗时才重新连接一次。服务商插件可以带 `logo`，`QuireSelect` 新增 `leading` 插槽，用来在值前显示图标。模型菜单改为两级：第一级显示模型和思考强度，点开后在原位置显示可搜索的模型列表或思考档位。

- Compacting a conversation leaves a “compacted” note after the latest answer and clears the context share measured before it; when there is nothing to compact yet, the status line says so. Retrying a failed request with another model opens the model list directly, and the panel header keeps its buttons visible when the conversation title is long.

  压缩对话后在最新回答下留下“已压缩”记录，并清掉压缩前的上下文占比；暂时没有可压缩的内容时状态栏给出说明。失败后“换个模型重试”直接打开模型列表；对话标题较长时面板标题栏的按钮不再被挤出。

- The AI workspace can be shown wide, with the conversation list beside the transcript, or as a full page with the document previewed beside it; hosts declare the layouts they arrange through `layouts` and `onLayoutChange`. The composer takes images and text files by picking, pasting or dropping: text files are read into the request, images go to models that read them, and a model that cannot gets a clear notice instead. An empty conversation opens a start page with the product's tasks and a template library, configured through `startPage`.

  AI 工作区新增宽屏（对话列表常驻在旁）与整页（文档在旁预览）两种布局，宿主经 `layouts` 与 `onLayoutChange` 声明自己能排的布局。输入框可选择、粘贴或拖入图片与文本文件：文本文件读进请求，图片交给能看图的模型，不能看图时给出明确提示。空白对话显示入口页，按产品给出常用任务与模板库，经 `startPage` 配置。

- Let people steer a running AI request, branch a conversation from an answer, compact a long conversation and pick skills with `/`. A message sent while the assistant is working is read by the model before its next step; a branched conversation keeps the model's memory up to that answer; failures name rate limits and an exceeded context and offer another model or compacting.

  AI 对话支持插话、从回答分出新对话、压缩对话记录，以及输入 `/` 选用技能。生成中发出的话，模型在下一步前会读到；分支出的对话保留到该回答为止的模型记忆；请求失败时区分限流与上下文超长，并提供换模型或压缩。

- Keep the AI conversations of each document. A new conversation no longer discards the previous one: the panel title switches between the document's conversations, which can be searched, renamed, pinned and deleted, and each conversation continues its own model memory after a reload. A status line shows the thinking level and how much of the model's context the conversation uses. Markdown and slide editors mount the assistant through one shared `mountQuireAiDocumentPanel()`; MD Editor keeps conversations when the host passes `documentKey`.

  AI 对话按文档保存。新建对话不再丢弃之前的对话：面板标题可切换本文档的对话，并支持搜索、改名、置顶和删除；刷新后每个对话都接着自己的模型记忆继续。状态栏显示思考强度和对话占用的上下文比例。Markdown 与演示文稿编辑器改用同一个 `mountQuireAiDocumentPanel()` 装配助手；MD Editor 在宿主传入 `documentKey` 时保存对话。

- Report whether an approved text edit was committed. If the source changed during review, expire the preview and show that the proposed edit was not applied.

  文字修改实际写入后才显示已批准。文档在审阅期间更新时，预览显示已失效，助手说明这次修改未写入。

## 0.1.0

### Patch Changes

- Simplify the chat welcome panel to a short question and three writing suggestions. Each suggestion uses the same small prompt arrow and fills the composer with an editable draft.

  聊天欢迎页以简短的提问和三条写作建议开场。每项建议前保留同一枚小箭头，点击即可将内容填入输入框并继续编辑。

- Queue follow-up messages with their original document selections, take them back into the draft, and resume the queue after a stopped or failed turn. Adjacent completed reasoning and read steps share an expandable summary. Long change reviews show the first three changes with the remaining entries one click away. Releasing a queued request preserves the active request's document preview.

  生成时可将后续消息连同当前选区排队发送，支持取回草稿，并在停止或失败后手动恢复队列。连续完成的思考和读取步骤合并为可展开的摘要。较长的审阅先显示前三处修改，其余修改可展开查看。撤回排队请求时保留当前请求的文档内预览。

- Show a filled stop control, keep multiline drafts editable during generation, and show answer code expanded. Chat preserves partial and historical replies, reports skipped edits and confirmed document changes in tool summaries, and lets users return an interrupted request to their draft.

  聊天生成时显示实心停止按钮并支持继续编辑多行草稿，回复中的代码默认展开。聊天面板保留中断和历史回复，在工具摘要中区分未执行的编辑、已写入的修改和结果未确认的操作，并支持将中断的原请求取回草稿。

- Show the selected passage above the chat composer and keep its quote with the sent or queued question. Removing the quote leaves the editor selection available for an explicit question through a request-bound selection read.

  在聊天输入框上方显示选区引用，并为已发送或排队的问题保留原文摘录。移除引用后，用户仍可明确询问所选内容，助手按该请求绑定的选区读取原文。

- Refresh the document chat workspace in Classic and Markdown editors. Suggested tasks lead into an editable draft, and queued requests share the composer with model controls. Change reviews distinguish old and new text and let readers inspect accompanying formatting. Desktop text bubbles keep their copy action alongside the message, and the jump-to-latest button appears only when there is content below.

  更新 Classic 和 Markdown 编辑器的文档对话面板。任务建议可直接填入草稿，待发送请求和模型控件共用输入区。审阅卡区分修改前后的文字，附带的格式明细可展开查看。桌面端文字气泡的复制操作移到消息旁，只有下方还有内容时才显示回到最新按钮。

- Use a single outlined round speech bubble for the chat launcher and panel heading in the Classic and Markdown editors, including while the panel loads.

  Classic 和 Markdown 编辑器的聊天入口与侧栏标题统一使用空心圆形对话气泡，加载时也显示同一图标。

## 0.0.3

## 0.0.2

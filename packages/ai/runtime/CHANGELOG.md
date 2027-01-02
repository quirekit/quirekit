# @quirekit/ai-runtime

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Whiteboard AI notes now ask the model to keep the original language of handwritten notes, describe flowchart steps separately from to-dos, and keep each table row with its own sources.

  白板整理笔记时，AI 会按手稿原文的语言生成标题和正文，区分流程步骤与待办，并按表格行整理内容，方便逐行回查原稿。

- Preview and save transcripts, meeting minutes, or open tasks as separate whiteboard notes. Minutes and tasks use local corrections offline. Transcripts keep repeated typed lines and link each one to its original.

  白板笔记支持预览原文转写、会议纪要与待办清单并另存副本。纪要和待办离线使用本机校正结果。转写保留重复的排印文字，逐行关联到对应原稿。

- Whiteboard note recognition now checks the complete request size, splits large pages, and links each line to its strokes. Retry a failed region without resending completed work. The editor keeps the source in view during review. Hosts can run the same recognition session without a window.

  白板整理手稿时会检查完整请求大小，按版面分区识别大页，并保留每行与原笔迹的关联。某一区识别失败后可单独重试。校对时原稿会避开笔记面板。宿主也能在无窗口环境中使用同一套识别流程。

## 0.5.0

### Patch Changes

- Long conversations are compacted at a usable context of 400,000 tokens by default instead of the model's full window, or at a model's lower price tier when it has one. The limit can be chosen per model. Besides the summary, a compaction keeps earlier requests in the person's own words and the plan of an unfinished task. Compactions report their progress and sizes, and one started by the person can be stopped while the next request waits in the queue.

  长对话默认在可用上下文达到 400K tokens 时压缩，不再等到接近模型上限；按长度分档计价的模型以低价档为准，也可以按模型调整。压缩除摘要外，还会保留较早的用户原话和未完成任务的计划。压缩过程会报告进度和前后大小，手动压缩可以停止，期间可以排队下一条请求。

- The assistant panel shows less noise and explains more. Compactions leave a marker that opens to the summary, the requests and the plan kept, with sizes before and after. Thinking, reading and editing steps share one line with their total time, while failed steps stay visible. Inserting a section counts as one change instead of also listing every renumbered section. A review that closed without a decision says whether its edits were written and what to do next. The header keeps the title, a new conversation and one menu; files, answer preferences, and context and usage have their own dialogs.

  AI 助手面板更简洁，也把结果说得更清楚。压缩后会留下标记，展开可看摘要、保留的原话和计划，并显示压缩前后大小。思考、读取和修改合并成一行并显示总用时，失败的步骤仍单独显示。新增一节只算一处修改，不再把后面重新编号的节也算进去。未经决定就关闭的审阅会说明修改有没有写入、接下来怎么做。顶栏只留标题、新对话和一个菜单，对话资料、回答偏好、上下文与用量各有自己的对话框。

- Reviews of assistant edits list a section it inserted, together with the empty paragraph that comes with it; before, such a section could be missing from the card. A compaction marker opens to your own words and the plan first, then a summary in your language without internal paragraph ids. Starting a compaction scrolls to its progress. While the assistant waits for your answer it says so, step titles are no longer cut short by a long status, and links to edited places always have a readable label.

  审阅 AI 的修改时，会列出它新增的一节，随节带来的空段落并入同一处；此前这一节可能不出现在卡片里。展开压缩标记，先看到你的原话和计划，再看到用你的语言写的摘要，不再出现内部段落编号。开始压缩时会滚到进度处。AI 等你回答时会明说，步骤标题不再被较长的状态挤短，修改位置的链接都有可读的名称。

- The AI asks before it accepts or rejects tracked changes in revision editing, and the review card says which: accept or reject, whose and what. Pictures, formulas, fields and note references inserted or deleted pending review show so in the document the AI reads, as text does, and a command on an object already deleted pending review says it awaits the user's decision.

  修订编辑模式下，AI 接受或拒绝修订前先请求批准，预览卡写明接受还是拒绝、是谁的、是哪种修订。待插入、待删除的图片、公式、域、脚注号在 AI 读到的文档里和文字一样带修订标记；命令打到已经待删的对象上时，提示已经待审、需要用户决定。

- With tracked changes on, each operation of an AI edit, and each replacement of its replace-all, is now its own change that can be accepted or rejected alone; adjacent changes of one AI run are still listed together.

  开着修订时，AI 一次编辑里的每个操作、以及“全部替换”的每一处，各是一条修订，可以单独接受或拒绝；同一次 AI 执行里相邻的改动仍合成一条。

- A tracked AI edit writes operations on one paragraph, such as inserting a chart and editing it, together again; only operations on one table are written one by one.

  修订模式下，AI 一次编辑里作用在同一段落上的操作（比如插入图表再改它）重新合在一起写；只有作用在同一个表格上的操作才逐个写。

- A tracked AI write falls back to a direct write, or to approval, only when the revision system refuses it as one it cannot record. One that records nothing new, as deleting what is already pending deletion, leaves the document as it is and tells the model it is already pending review.

  修订模式下的 AI 写入，只有修订系统明确拒绝、说记不下时，才改为直接写入或请求批准。没有记下新修订的写入（比如再删已经待删的内容）不改文档，并告诉模型这些内容已经在等待审阅。

- Text written by AI that contains many unclosed `[` or `*` markers is now parsed at once instead of freezing the page; markers that never close stay as ordinary text.

  AI 写入的文字含大量未闭合的 `[` 或 `*` 时，现在会立即解析完成，不再让页面长时间无响应；没有闭合的标记照常作为普通文字保留。

- When the revision system refuses an AI edit in revision editing, the AI is told which kinds of content it cannot record.

  修订编辑模式下修订系统拒绝 AI 的编辑时，AI 会收到具体是哪类内容记不下。

- The AI review card now lists a tracked request's changes as the review panel does, with the same entries, text and places, naming table rows and columns it adds or removes. A direct edit that adds or removes table rows or columns no longer shows the cells that stayed as changed.

  AI 审阅卡片现在按审阅栏列出这次请求的修订：条数、文字、位置都一致，增删的表格行列会写明。直接编辑增删表格行列时，留着的单元格不再被写成修改或删除。

- The assistant now knows what became of its edits: accepted, rejected, decided one by one, undone or redone. The next request tells it what changed, and compaction summaries state the final result instead of calling settled edits pending. Review cards follow undo and redo. The assistant can also look at pages that were never scrolled into view, with either render backend.

  AI 现在知道自己的修改最后怎么样了：接受、拒绝、逐条处理、撤销还是重做。下一次请求会告诉它有哪些变化，压缩摘要也按最终结果写，不再把处理过的修改说成待审阅。审阅卡会随撤销和重做更新。没有滚动到的页面，AI 也能直接查看，两种渲染方式都支持。

- An AI edit no longer deletes rows or columns that are already pending deletion for good, and says so; an operation on a row an earlier one of the same edit deleted fails with that reason. Deleting rows and columns takes an optional `count`. Every write of one AI request, over several edit calls, is one undo.

  AI 编辑不再把已经待删的行、列真的删掉，并说明原因；同一次编辑里，前面已删掉的那一行再被指到，这一项报失败并写明原因。删行、删列可以带 `count` 一次删几行、几列。一次 AI 请求里的所有写入，即使分了几次编辑，按一次撤销就回到请求之前。

- Rows and columns that several operations of one AI edit name are the ones the model read, so "delete row 2, then row 3" deletes those two rows; an operation whose row an earlier one deleted fails. In tracked mode operations on one table are written one after another, as two requests would, and one undo still takes the whole edit back.

  AI 一次编辑里几项操作说的行号、列号都按读出时的表算，"删第 2 行、再删第 3 行"删的就是这两行；前面已删掉目标行的那一项报失败。修订模式下同一张表的几项操作依次分开写，结果和分两次请求相同，按一次撤销仍回到编辑之前。

- Ask the assistant to draft a notice in a blank OFD, review all paragraphs together, and undo the insertion in one step. The editor keeps the title, recipient, body, issuing organization and date editable after reopening. Manual input takes precedence if the document changes during review.

  在空白 OFD 中让助手起草通知，整篇预览后一次写入，也可以一步撤销。标题、主送、正文、落款单位和日期在保存重开后仍可编辑。审阅期间如有人工输入，编辑器保留人工内容，旧草稿不再写入。

- A command now returns `false` when tracked changes refuse the AI edit it made, and the editor emits `transactionRefused`. Before, the document stayed as it was while the command reported success.

  AI 的改动记不成修订而没有执行时，命令现在返回 `false`，编辑器同时发出 `transactionRefused` 事件。以前文档没有变，命令却报告成功。

- Whiteboard extensions can run cancellable tasks on the current page or selection and link results back to unchanged source objects. The AI runtime can organize an isolated snapshot into paragraphs and tasks using the configured vision model.

  白板扩展可针对当前页或选区执行可取消的任务，并从结果定位到尚未变动的原稿对象。AI 运行时可通过已配置的视觉模型，将独立快照整理为段落和待办。

- Keep two-finger scrolling separate from zoom across floating controls. Select individual strokes inside frames, edit connector bends and ends, organize reusable groups, and choose sticky-note and web preview styles in Vue and React. The assistant now shows loading feedback immediately, reads the selected objects, lists supported operations, and automatically renders just the selection for visual requests, or the current page when nothing is selected. Applying edits still needs confirmation. Whiteboards, mind map relationships and text warping now share Bézier geometry.

  双指滚动经过悬浮工具栏时继续平移，捏合才缩放。Vue 和 React 白板支持在分区内框选线条、拖动连线端点和弯曲位置、分组整理收藏，以及切换便签和网页预览样式。AI 助手打开时立即显示加载状态，可读取选中的对象、列出支持的操作，模型看图时自动提供发送消息时的选区，仅在未选中对象时提供本页。应用修改仍需确认。白板、导图关系线和艺术字共用贝塞尔几何计算。

- Word text reads and queries now show the current value of a pending replacement. Review views keep both values and their authors. Exact searches and replacements no longer match a phrase assembled from deleted and inserted text.

  Word 正文读取和查询现在显示待审修订的新值。审阅视图保留新旧值及作者。精确查找和替换不会再把删除内容与插入内容拼成一次命中。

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

- Follow up on previously attached documents in the same conversation, search for passages, read selected sections together and calculate numeric summaries locally. Vision models can inspect requested reference pages in supported editors. Hosts can configure file limits, model-specific image handling, parsers, OCR and search ranking.

  同一对话可以继续引用已添加的文档，检索片段、批量读取指定部分，并在本地汇总表格数值。支持看图的模型可在相应编辑器中按需查看附件页面。宿主可配置文件限制、不同模型的图片处理方式、解析器、文字识别和检索排序。

- Resume interrupted document tasks from a reviewable draft, adjust live plans, stop individual helpers and inspect file reads and model usage. Conversation files can be reused or reparsed, with opt-in retention of originals and local preferences. The editor integrations offer native delivery actions, guarded history for Classic and presentations, and direct insertion of original pictures into slides.

  中断后可先核对续做草稿，执行中可调整计划、停止单个子任务，并查看附件读取范围和模型用量。会话资料可复用、重新解析，原件和偏好可按需保存在本机。各编辑器按自身能力提供保存或下载操作，Classic 与演示文稿支持核对版本后回退连续修改，演示文稿还可直接插入聊天原图。

- Selected PDF text can be drafted into an editable mind map or flowchart by the host's model. The draft opens in the diagram workspace and is inserted only after it is saved.

  PDF 选文可由宿主模型起草成可编辑的思维导图或流程图，草稿先在图表工作区打开，保存后才插入。

- Whole-document summaries now end with a short overall summary and a few key points, each linked to its source pages, instead of restating every part; the part summaries stay available as reading notes.

  全文摘要读完各段后改为给出一段简短的整体总结和少量要点，并附原文页码，不再逐段复述；各段摘要作为阅读过程保留，可展开查看。

- The presentation assistant can read slide text for summaries, compare four slides per image and zoom in on selected pages of the open deck or an attached PPTX. It reuses unchanged pictures and keeps animation checks separate. Models without image input can still read extracted text. Reattach a reference after reloading to inspect its layout again.

  演示文稿助手可按需读取文字做摘要，将当前稿或附件 PPTX 每四页合成一张总览图，再单看指定页。未变化的画面可复用，动画帧单独检查。纯文字模型仍可读取提取出的文字。重新加载对话后，如需再看参考稿的版式，请重新添加原文件。

- The presentation assistant sends the current slide and a short index for longer decks, reads other slides on demand, and reports edits with compact text and animation summaries. It can draw the first slide as soon as the content and style are settled.

  演示文稿助手处理长稿时只附当前页和简短索引，按需读取其他页面。修改文字或添加动画后只返回相关结果和需要处理的问题。内容和风格确定后即可开始绘制第一页。

- The presentation assistant can check a deck or a range for unfinished text, inconsistent titles and chart labels, broken number and unit pairs, font substitution risks, and PPTX issues. Generated slides reuse native layouts and editable placeholders. Stacked columns and bars no longer offer incompatible outside-end labels.

  演示文稿助手支持按整稿或页段审查待补文字、标题与图表标签差异、数字和单位断行、字体替换风险及 PPTX 文件问题。生成的幻灯片可以复用原生版式和可编辑占位符。堆积柱形图和条形图不再提供不兼容的外侧末端标签位置。

- The presentation assistant preserves distinctive typography and colours during revisions. It can highlight one figure with supporting prose and draw interwoven rings or waves as editable vectors. Slide review now accounts for titles beside the main figure when measuring whitespace.

  演示文稿助手改稿时会保留原有字体和配色特征，可用一个主数字和简短正文呈现结论。新增可编辑的交织环纹和波纹。版面检查会识别标题和主数字并排的构图，减少留白误报。

- The presentation assistant chooses layouts based on what the evidence shows and can consult six editable examples on demand. It can emphasize a key figure, flag competing metrics, underfilled cards and repeated layouts, and report the width or height needed to fit overflowing text.

  演示文稿助手会根据内容关系选择版式，按需参考六个可编辑的整页范例。指标组可突出关键数字。审稿时会提示多个指标争夺焦点、卡片留白过多和连续重复的构图，并在文字溢出时给出所需的宽度或高度。

- Select cells in a personally sorted or filtered worksheet and ask the assistant to fill them in the order you see. The preview identifies the original cells. Changing the sort or filter invalidates the pending approval and leaves the workbook unchanged. Workbook SDK hosts can supply a view selection with the visible row order.

  在个人排序或筛选后选中单元格，即可让 AI 助手按屏幕顺序填充。预览标明原表中将修改的单元格。等待批准时更改排序或筛选，旧预览会显示已失效，工作簿保持原样。接入工作簿 SDK 时可提供选区内可见记录的顺序。

- Cut and paste within a workbook now moves fully selected comments and notes with the cells, including replies and resolution status. A conflicting destination leaves both discussions intact so you can retry elsewhere. AI reviews show the old and new discussion ranges before approval.

  在同一工作簿内剪切粘贴时，完整选中的评论和批注会随单元格移动，保留回复和解决状态。目标位置发生冲突时，两边的讨论都保留，可换个位置继续粘贴。AI 审阅会在批准前展示讨论的原位置和新位置。

- Find and replace now keeps multiple selected areas and follows the displayed order after a personal sort. Hidden cells are skipped by default. Including them shows their count before replacing. AI search uses only visible values in the chosen scope. The assistant can preview and replace text in a filtered or sorted selection, with the original cells checked again before approval.

  查找与替换保留多区域选区，按个人排序后的显示顺序定位，默认跳过隐藏单元格。主动包含隐藏项后，确认框会显示其中隐藏的格数。AI 查找仅使用指定范围内的可见显示值。助手支持在筛选或排序后的选区中预览和替换文字，批准时复核原表位置。

- Copy and Format Painter now skip hidden rows and columns. Cut and ordinary paste stop before changing hidden cells. Choose Paste only to visible cells to fill the visible positions. If the browser blocks menu access to the clipboard, a paste prompt keeps your chosen action and destination. The assistant can preview and apply distinct values or formulas to a filtered or sorted selection in display order.

  复制和格式刷会跳过隐藏的行列。剪切和普通粘贴遇到隐藏位置时会停止，可通过「仅粘贴到可见单元格」写入可见位置。浏览器限制菜单读取剪贴板时，可在提示框中手动粘贴，保留原操作和目标。AI 助手能按筛选或排序后的显示顺序，预览并写入各格不同的值或公式。

- Hiding or showing rows and columns and folding or expanding groups now keep the existing grid in place. Frozen panes, selection, filters, wrapped row heights and subtotals stay in sync through undo, redo and shared edits. AI approvals describe the affected rows and columns in the interface language and list layout changes individually when the whole proposal fits in the preview.

  隐藏或恢复行列、折叠或展开分组时，表格会在原画布上更新。撤销、重做和协同编辑时，冻结区域、选区、筛选、自动行高和分类汇总会同步更新。AI 审批按界面语言显示涉及的行列和操作，能完整列出的纯行列修改会逐项展示。

- Clearing contents and applying cell formats now skip filtered, hidden and collapsed rows and columns. Number format and indent dialogs show how many visible cells will change and stop if the view changes. The assistant can preview and apply these edits to the visible selection, with localized format descriptions and one-step undo.

  清除内容和设置单元格格式会跳过筛选隐藏、手动隐藏及分组折叠的行列。数字格式与缩进弹窗会提示受影响的可见格数，视图变化后会停止应用。AI 助手也能按可见选区预览和执行这些操作，审批时按界面语言展示格式变化，提交后可一次撤销。

## 0.3.3

### Patch Changes

- Add a model-backed outline task for paginated documents, with bounded page excerpts and checked physical destinations.

  为分页文档添加模型目录任务，使用有界的页面摘录并校验物理页定位。

- Expose the shared chat workspace with an answer detail slot and support captured fixed-page reading requests with bounded conversation context.

  开放通用 AI 会话面板的回复详情插槽，并支持固定版式阅读请求捕获原文修订及有限的对话上下文。

- Summarize long fixed-page documents using bounded batches sized by original text. Publish the first section early, verify subsequent batches concurrently in physical page order, and report pages without available text alongside unverified ranges.

  长固定版式文档按原文字量组织摘要批次。首段优先显示，后续批次并发核验并依物理页顺序发布。摘要分别提示未取得文字的页和无法核验的范围。

- Describe quoted insertion on fixed pages with room on the original line, including editable PDF Form text. Layout errors explain when the proposed insertion exceeds the space available at its original location.

  固定版式的引文插入支持原行有足够空间的文字，包括 PDF 中可写回的嵌入文字。新增内容超出原位可用范围时，编辑错误会说明空间限制。

- Support reviewed native text replacements in fixed-page document sessions. The shared document tools read bounded page excerpts, describe the exact replacement command, and record a receipt after the host accepts the change.

  定版文档会话支持经确认的原生文字替换。通用文档工具按需读取页内片段并说明精确替换命令，宿主接受修改后记录回执。

- Report fixed-page write validation separately from quotation lookup. An edit that cannot be verified in the native layout stops before approval.

  固定版式的 AI 编辑分别报告原文定位与写入校验的结果。无法在原版式中核验的修改会在审阅前结束。

- Discover native PDF text edits through shared command descriptions. In addition to exact replacement, the AI editor can propose inserting text after a verified quotation in a paragraph that can reflow. The same operation definition drives validation and editing help, and each approved change is a native PDF revision.

  PDF 通过共用的命令自描述机制公开原文编辑。除了精确替换，AI 还可以提议在可续排段落的指定原句后插入文字。参数校验和编辑帮助来自同一操作定义，批准后写入一个原生 PDF 修订。

- Recover from an invalid fixed-page summary once using the same source excerpts. Verify Chinese quotations across layout spacing differences and return the original spelling for navigation.

  固定版式全文摘要遇到无效回复时，复用同一批原文重试一次。核验中文引文时兼容汉字间排版空格，并用原页字串定位。

- Answer fixed-page questions from explicitly requested pages or locally retrieved excerpts, with verifiable quotations and the physical pages used.

  固定版式问答可直接读取指定页，或从本地检索相关原文，并返回可核验的引文及本次使用的物理页范围。

- Expose whether a Host profile accepts an explicit request to disable reasoning and export the matching request header name. Preserve layout line breaks, numbers and explicitly marked spelling examples when verifying proofreading suggestions.

  公布 Host 模型是否支持按请求关闭思考，并导出对应的请求头名称。核对校对建议时保留版面换行、数值和明确标出的错词示例。

- Add an opt-in overview for multi-section page summaries. Each theme links to verified source excerpts, and chat hosts can render structured final answers while keeping their full copyable text.

  支持从多个已核验的页段摘要归纳全文主题，每个主题保留可定位的原文出处。通用对话支持由宿主呈现结构化答复，并保留可复制的完整内容。

- Translate selected passages or full fixed-page documents in bounded requests and publish bilingual results with exact source offsets and page coverage.

  为固定页面文档提供选文与全文翻译，按有界批次处理，逐页返回可核对原文位置的双语结果及覆盖状态。

- Add page-based questions, summaries, explanations and draft rewrites with quotations checked against the supplied source text.

  支持分页文档问答、摘要、选文解释与改写草稿，并对照原文校验引文和页码。

- Allow readers to request revisions to the style, structure, or length of selected fixed-page text while checking source quotations against the selected passage.

  支持按用户要求调整固定页面选文的风格、结构或篇幅，并对照本次选文核验原文引文。

- Translate native fixed-page paragraphs in bounded batches while retaining the host's source offsets for a layout-preserving copy.

  固定页面翻译可按原生段落批处理，并保留宿主提供的原文位置，用于生成沿用原版式的副本。

- Add proofreading for fixed-page documents with exact source excerpts, proposed replacements and page coverage.

  为固定版式文档增加校对能力，逐条核对原文、替换建议与页码，并报告校对覆盖范围。

- Offer fixed-page selected-text continuation with verified source citations and a separate draft to append after the selection.

  支持对固定页面的选文生成续写，核验原页引文并单独返回可追加的建议。

- Keep every verified section of a multi-batch fixed-page summary. Report which physical pages could not be verified after retrying a batch.

  保留多批次固定版式文档摘要中已核验的各段，并报告重试后仍未通过核验的物理页。

- Retry empty or invalid fixed-page summaries in smaller physical page groups after a repeated failure. Reuse the captured text and report any pages that still lack a verified summary.

  固定版式文档摘要连续返回空回复或无效回复时，复用已读取的文字按物理页拆分重试，并指出摘要仍未通过核验的页。

- Show each verified PDF summary section and its page citations in the shared AI panel as it becomes available. Keep those sections usable when generation stops or the model request fails, and display the same provider failure categories as other AI requests.

  PDF 摘要的每一段通过核验后，即可在通用 AI 面板阅读并定位原页。停止生成或模型请求失败时，已核验的内容和出处仍可使用。模型失败原因沿用通用 AI 的分类。

## 0.3.2

### Patch Changes

- Picture placeholders whose picture could not be generated are shown to the slides assistant as failed instead of still being filled, so it can describe a different picture or remove the placeholder; review cards call these placeholders pictures.

  演示文稿助手能看到生成失败的配图占位，不再当成仍在生成，可以换一个画面描述重新生成或删除占位；审阅卡片中这类占位称为“配图”。

## 0.3.1

### Patch Changes

- Add dashboard background pictures that persist in XLSX and appear in PNG, PDF and clipboard exports. Apply them through the same undoable workbook command in the editor and AI review.

  仪表盘支持选择图片背景，保存到 XLSX 后可在 QuireKit 中恢复，PNG、PDF 和剪贴板图片使用同一背景。手工编辑与 AI 审阅共用可撤销的工作簿命令。

- Edit fixed-size floating pictures in native XLSX files. Pictures can move with their anchor cells and keep their size as row heights and column widths change. The drawing toolbar and workbook commands can switch between placement modes.

  支持编辑原生 XLSX 中的固定尺寸浮动图片。图片可跟随起点单元格移动，在行高和列宽变化时保持尺寸。绘图工具栏和工作簿命令均可切换定位方式。

- Allow manual workbooks to recalculate before XLSX saves. Preserve the native save option and formula caches, and let the assistant configure the option through workbook review.

  手动计算模式支持保存 XLSX 前重新计算。保存原生选项与公式缓存，AI 可以通过工作簿审批设置此选项。

- Set, update, or clear native table calculated columns from table settings or the workbook assistant. Rules follow new rows and are preserved in XLSX, while individual overrides are kept by default.

  支持在表格设置和工作簿 AI 中创建、更新和移除原生计算列。公式可随新增数据行续填并保存到 XLSX，默认保留单格例外。

- Edit XLSX workbooks with native scalar calculated columns. Extend those formulas when rows join the table, preserve individual cell values and formulas, and include generated formulas in AI review, undo, and XLSX export.

  支持编辑含原生标量计算列的 XLSX。扩展表行时自动续填计算公式，保留单格手工输入，将生成的公式纳入 AI 审阅、撤销和 XLSX 导出。

- Add worksheet slicers for ordinary PivotTables. A slicer filters connected reports together, supports undo and collaboration, and travels with its native XLSX selection, placement, and report connections.

  普通数据透视表支持工作表切片器。一个切片器可以联动筛选多张同源报表，支持撤销和协作，并将选择、位置和报表连接保存为原生 XLSX。

- Build presentations on a school's or company's own template. Upload a PowerPoint file under Design → Template, and the deck uses its pages, colours and fonts; the AI assistant fills those pages instead of designing its own. Hosts can offer their templates through the `templates` option.

  演示文稿可以使用学校或公司的固定模板。在“设计 → 模板”中上传 PPT 文件，稿件就使用它的页面、配色和字体，AI 助手也按这些页面填写内容。宿主可以用 `templates` 选项提供自己的模板。

- Repeat worksheet rows at the bottom of each printed page in PDF and OFD. The shared print layout command supports approval and undo, and XLSX preserves the setting as the worksheet-scoped WPS print title.

  支持在 PDF 和 OFD 的每页底部重复工作表行。打印设置与 AI 共用可审阅、可撤销的工作簿命令，XLSX 使用 WPS 的工作表局部底端标题定义保存该设置。

- Keep conversations with Qwen models on Alibaba Cloud cached from one request to the next, which lowers input costs, and turn their thinking off when the thinking level is off. An overdue provider account is now reported as a quota problem instead of a connection failure, and tool arguments that a model writes as JSON text are accepted.

  阿里云上的通义模型在多轮请求之间稳定命中缓存，降低输入费用；思考档位设为关闭时真正关闭思考。服务商账号欠费时提示额度问题，不再提示检查连接；模型把工具参数写成 JSON 文本时也能正常执行。

- Save the approved reconciliation rule on its result sheet. Reuse rules in the current workbook or load them from a local XLSX to reconcile a new period, with exact column mapping, review, and undo.

  将确认过的对账口径保存在主结果表中。支持复用当前工作簿的口径或从本地 XLSX 载入上期口径，核对本期列映射与差额后生成结果，支持整笔撤销。

- Allow saved workbook merges to refresh with their sources. Review the affected output, keep source changes and generated cells in one undo step, and retain the setting when reopening XLSX files.

  支持工作簿内保存的合并结果随来源更新。可以审核受影响的结果范围，一次撤销恢复源数据和汇总，重开 XLSX 后继续使用自动更新。

- Generate forecasts with an optional seasonal cycle and prediction intervals. The workbook calculates editable formulas and chart series from the selected history. AI analysis presents the calculated result for review before writing it to the workbook.

  预测支持指定季节周期和预测区间。工作簿根据选定的历史数据生成可重算的公式和图表系列，AI 数据分析在写入前展示实际计算结果供审阅。

- Translate a visible text selection with a configured model. Review and copy the literal results, or write them back in one undoable workbook edit.

  用已配置的模型翻译选区中的可见文字。支持逐格核对和复制译文，也可以确认后一次写回并撤销。

- Preview duplicate records by comparison columns and highlight every matching row with a color for its group. The workbench and AI share the same undoable formatting command, and the fills persist in XLSX.

  按比较列预览重复记录，并使用组内一致的颜色高亮每条匹配行。工作台与 AI 共用可撤销的格式命令，填色随 XLSX 保存。

- Turn selected worksheet text into structured records with a configured model. Review the extracted table and insert it beside the source, replace the reviewed text, or create a new worksheet in one undoable edit.

  用已配置的模型从选区文字提取记录。核对表格后可插入原文右侧、替换原文或新建工作表，整笔操作可撤销。

- Extend native tables when entering or pasting consecutive data rows immediately below them. Publish new records, the table range and updated structured references together for manual and reviewed AI edits, with undo and native XLSX export.

  在原生表尾连续录入或粘贴时扩展数据行。人工和 AI 审阅共用工作簿事务，同步更新记录、表范围和结构化引用，支持一次撤销与原生 XLSX 保存。

- Add a workbook option to calculate at displayed precision. The editor and AI use the same reversible edit to round numeric inputs and formula results. XLSX files retain the native setting.

  新增工作簿「计算以显示精度为准」选项。编辑器和 AI 共用可撤销的工作簿命令，按数字格式舍入数值与公式结果。XLSX 保留对应的原生计算设置。

- Group and ungroup worksheet shapes, connectors and floating pictures from the grid or in an AI edit. A group moves and changes drawing order as one unit, and supported groups remain editable after saving and reopening XLSX.

  可在网格中或通过 AI 修改，将工作表形状、连接线和浮动图片组合或解除组合。组合可以整体移动和调整层级，支持的组合保存为 XLSX 后仍可编辑。

- Change worksheet drawing layers from the contextual toolbar or grid menu. The workbench and AI use the same undoable command, and XLSX preserves the order of shapes, pictures, connectors and charts.

  从绘图工具栏或右键菜单调整工作表对象层级。工作台与 AI 共用可撤销的命令，XLSX 保留形状、图片、连接线和图表的前后顺序。

- Set horizontal and vertical print centering independently in the sheet editor or through AI review. Save both settings in native XLSX and use them in page previews, PDF and OFD.

  打印设置支持独立开启水平和垂直居中。工作台与 AI 审阅使用同一工作簿命令，原生 XLSX 保存设置，分页预览、PDF 和 OFD 按各页应用。

- Create editable XY scatter charts with independent series ranges, numeric axes, and five line and marker styles. Charts update with source data and support undo, AI review, room synchronization, and native XLSX round trips.

  创建可编辑的 XY 散点图，每个系列可指定独立范围，两个数值轴可设置上下界，支持五种连线和标记样式。图表随源数据更新，并支持撤销、AI 审阅、房间同步及原生 XLSX 保存重开。

- Add reviewed smart wrapping for selected worksheet notes. Insert line breaks at exact phrases while preserving the original characters and rich text, then save and undo the text and wrap format together.

  为所选单元格中的说明文字提供可审阅的智能换行。按原文片段插入换行，保留字符和富文本，并将文本和换行格式一并保存和撤销。

- Choose, customize, and clear worksheet tab colors from the tab menu. Tab colors support undo, room synchronization, AI approval, and native XLSX round trips.

  在工作表标签菜单选择、自定义和清除标签颜色。设色支持撤销、房间同步、AI 审批和原生 XLSX 保存重开。

## 0.3.0

### Patch Changes

- Create and review editable workbook charts from the Data analysis panel. Render the approval image from the selected worksheet values and publish the native chart after approval.

  在数据分析面板从选区生成并审阅可编辑图表。审阅预览使用工作表实际值，确认后发布原生图表。

- Create and edit native combination charts with individual column, line, or area series, primary and secondary value axes, and percentage ticks. Keep the chart settings through workbook review, undo, room synchronization, and XLSX round-trips.

  创建和编辑原生组合图，为各系列选择柱形、折线或面积及主次轴，并设置刻度范围和百分比格式。工作簿审阅、撤销、协作同步与 XLSX 重开沿用同一套配置。

- Add cell comments with replies, resolution and author permissions. Keep comments with their cells through structural edits, room history, and XLSX saves. Comment writes from the workbook assistant require approval.

  新增可回复和解决的单元格评论，并按作者及房间权限管理。评论随单元格结构调整、协作记录和 XLSX 保存同步保留。表格助手发表或修改评论需要审核。

- Insert copied rows or columns from the heading menu, including between sheets in the same workbook. A single workbook operation adjusts formulas, retains styles and dimensions, and supports undo, collaboration, AI review, and XLSX round trips.

  支持从行列标菜单插入复制的整行或整列，也可在同一工作簿的不同工作表之间使用。公式、样式和尺寸由同一次工作簿操作处理，支持撤销、共编、AI 审阅和 XLSX 保存重开。

- Calculate a prepared workbook edit in isolation so the assistant can read dependent cells or totals before submitting changes for approval.

  在隔离视图中计算工作簿候选。助手可以先读取受影响的单元格和汇总，再将正式修改交给用户审阅。

- Use ranges on other worksheets, defined names, and dynamic array results as dropdown sources. Live options follow source edits and collaboration updates. The workbench and workbook AI share validation, approval, undo, and native XLSX round trips.

  下拉列表支持同簿跨表区域、定义名称和动态数组结果。选项随来源调整和多人编辑更新。工作台与工作簿 AI 共用校验、审阅、撤销及原生 XLSX 往返。

- Create dashboard sheets with live metrics, grouped charts, and notes. Configure their sources and layout, review the same workbook commands in the assistant, and retain dashboard settings when reopening XLSX files in QuireKit. Export the full dashboard as PNG or PDF, or copy it as an image.

  在工作簿内创建仪表盘，添加随来源更新的统计卡、分组图表和文本。可配置来源和布局，在助手中审阅同一组工作簿命令，并在 QuireKit 重开 XLSX 时恢复配置。支持导出整张仪表盘为 PNG、PDF 或复制为图片。

- Mount a real browser worksheet over the workbook session, keep native cell edits in canonical history, and open and save the supported XLSX cell and formula subset through a shared package writer.

  浏览器工作表接入工作簿会话，格内输入与 AI 修改共用历史。XLSX 支持的单元格和公式通过同一包写出路径完成打开与保存。

- Edit native table column headings through the grid, formula bar, clipboard, and workbook assistant. Structured references follow the renamed columns through undo, collaboration, and XLSX export.

  支持通过网格、公式栏、剪贴板和工作簿助手编辑原生表列标题。结构化引用跟随列名更新，并支持撤销、协作和 XLSX 导出。

- Apply, clear and reapply filters on native Excel tables from the workbench or assistant. Table filters keep independent row visibility, recalculate subtotals and persist through room replay, undo and XLSX reopen.

  支持在工作台或 AI 助手中应用、清除和重新应用原生 Excel 表格筛选。各表独立记录筛选隐藏行并重算分类汇总，支持协作同步、撤销及 XLSX 重开。

- Add a column menu button, clearer type and filter icons, and a compact filter and date layout. Tab through dropdown option inputs in order. Choose a checkbox state in an empty cell without filling the column. Save and reapply independent structured table and table filter sort criteria through the workbench or AI.

  在活动列增加菜单按钮，完善列类型和筛选图标，收紧筛选和日期浮层的间距。下拉选项可按输入顺序使用 Tab。复选框列的空格可以逐格选择状态。结构化表及其筛选区域可分别保存排序条件，并在工作台或通过 AI 重新应用。

- Show editable totals rows on native tables and choose per-column subtotals from the grid. The workbench and AI share the workbook command, with history, room synchronization and native XLSX round-tripping for remembered formulas and labels.

  支持在原生表显示可编辑的汇总行，并在格内选择各列统计方式。工作台和 AI 共用工作簿命令，支持历史、房间同步和原生 XLSX 重开，保留关闭汇总行前的公式与标签。

- Save multi-key personal sorting alongside filters in named worksheet views. Readers can switch independently, and the criteria survive XLSX export and reopening. AI edits use the same reversible workbook command and show the order of sort keys for review.

  命名工作表视图可同时保存筛选和多级个人排序。查看者可独立切换，排序规则随 XLSX 保存及重开。AI 使用同一个可撤销命令，审阅时显示排序键的顺序。

- Add native calculated fields to PivotTables. Field formulas use group totals, can reference other calculated fields, and share validation, review, undo, and XLSX round trips with the workbench and assistant.

  数据透视表支持原生计算字段。公式在分组汇总后计算，可引用其他计算字段，经同一工作簿命令校验、审阅、撤销和保存重开。

- Group PivotTable dates by days and clock components, or summarize consecutive dates in fixed multi-day intervals. The workbench and AI share the same settings, review, and undo. Native XLSX retains grouping and exact date-time boundaries.

  数据透视表支持按日、小时、分、秒，以及固定天数分组。工作台和 AI 共用分组、审阅和撤销流程，原生 XLSX 保留分组及日期时间边界。

- Group times of day in PivotTables by hours, minutes, or seconds with optional clock bounds. Keep the original serials and native XLSX groups, and allow the assistant to propose the same edits for review.

  数据透视表支持按小时、分和秒统计纯时间，并可指定起止时刻。保留原有序列值和 XLSX 原生分组，助手可通过同一命令提交修改供审阅。

- Group selected PivotTable members under custom names and switch between group totals and member details. Preserve discrete group membership in native XLSX and use the shared workbook command for AI review and undo.

  数据透视表支持为选中的成员建立命名分组，并切换组汇总和成员明细。原生 XLSX 保留分组，人工与 AI 共用工作簿命令、审阅和撤销。

- Group PivotTable dates by year, quarter, and month with automatic or fixed date bounds. Preserve editable native groups in XLSX and include grouping in AI review, refresh, and undo.

  数据透视表支持按年、季度和月分组，日期范围可自动确定或手动设置。XLSX 保留可编辑的原生分组，人工与 AI 共用审阅、刷新和撤销。

- Filter PivotTable row and column fields by member or caption and sort them by caption from the report headings. Save the settings in native XLSX and use the same workbook command and review flow for AI edits.

  透视表行列标题支持成员筛选、标签条件与标签升降序。设置随原生 XLSX 保存，助手与工作台共用工作簿命令和审阅流程。

- Expand or collapse PivotTable groups on rows and columns. Preserve grouped totals, saved source records, button visibility, and independent field item states in native XLSX files.

  支持展开和折叠透视表的行列分组。汇总、缓存记录、按钮显示设置及各字段成员的展开状态可随原生 XLSX 保存重开。

- Combine named PivotTable groups into higher grouping levels. Keep level-specific filters and expanded items, undo changes, and reopen native XLSX files with the hierarchy intact.

  支持把数据透视表已有的自定义组组合为上一级。各层的筛选和展开状态可随原生 XLSX 保存和重开，分组修改可以撤销。

- Group PivotTable row and column fields into numeric intervals with a positive step and automatic or fixed bounds. Preserve native XLSX groups and include their settings in AI review, refresh, and undo.

  数据透视表的行列字段支持数值区间分组，可设置正步长与自动或手动起止。XLSX 保留原生分组，人工与 AI 共用设置、刷新和撤销。

- Support tabular, outline, and compact PivotTable reports with repeated labels and native XLSX round trips. Compact labels keep their typed values and carry indentation through grid formatting, clipboard formatting, and output.

  数据透视表支持表格、大纲、压缩形式和标签重复，布局可随原生 XLSX 保存重开。压缩标签保留原有数据类型，缩进随网格样式、格式粘贴和导出呈现。

- Add blank rows after PivotTable groups and independent display settings for empty and error values. Preserve the settings in native XLSX files and include them in workbook edit review.

  支持在透视表分组后插入空行，分别设置空值和错误值的替换。设置可随原生 XLSX 保存重开，也可在工作簿修改审阅中核对。

- Open the cached records behind a PivotTable result as a new worksheet with an editable table. Double-click a value, use the context menu, or ask the workbook assistant. Preserve the detail option in XLSX and undo the new worksheet in one step.

  数据透视表支持双击数值、右键或通过工作簿助手将汇总对应的缓存记录展开为可编辑表格。XLSX 保存明细开关，新建明细表可以一次撤销。

- PivotTable measures can show percentages of row, column, grand or parent totals and calculate an index. The workbench and assistant keep the display setting, numeric results, and native spreadsheet errors together in the same reviewable edit and XLSX round trip.

  数据透视表支持行、列、总计和父级占比及指数。工作台和助手通过同一次可审阅的工作簿编辑保存设置、数值和原生错误，支持撤销与 XLSX 往返。

- Filter and sort PivotTable headings by a selected value summary. Rank groups by item count, cumulative percentage, or cumulative amount. Preserve the conditions and evaluation order in native XLSX and review the same changes in the workbook assistant.

  数据透视表行列标题支持按所选值项筛选和排序。排名可使用项数、累计百分比或累计求和。原生 XLSX 保留条件和执行顺序，工作台和工作簿助手采用同一命令与审阅流程。

- Place PivotTable values on rows or columns and order them among the grouping fields. Preserve the placement in shared edits, AI reviews, undo, and native XLSX files.

  数据透视表支持将「数值」放在行区或列区，并调整它在分组字段之间的位置。协作编辑、AI 审阅、撤销及原生 XLSX 文件均保留该位置。

- Keep saved WPS AI formula results readable and usable in local calculations, collaboration, and XLSX export. Identify the origin of those results in the formula bar and workbook assistant.

  保留 WPS AI 公式的已保存结果，支持本地计算引用、协作和 XLSX 导出。公式栏与工作簿助手都会标明结果来源。

- Create editable summary worksheets with native formulas and source links. Review calculated totals from the Data analysis panel, or export typed source values and formulas to a standalone XLSX file.

  创建包含原生公式和来源链接的可编辑汇总表。数据分析面板可审阅实际计算结果，也可从选区导出保留数据类型和汇总公式的独立 XLSX。

- Recognize selected PNG or JPEG files with a configured vision model. Review the source and editable results, match existing headings or create a worksheet, and apply the import as one reversible workbook edit.

  使用已配置的视觉模型识别所选 PNG 或 JPEG。对照原图校对结果，可匹配现有表头或新建工作表，整批写入可一次撤销。

- Sort worksheet records by a custom sequence and choose pinyin or Chinese stroke order. Save the criteria as native XLSX sort state, then reopen and reapply them through the editor or the shared AI commands.

  工作表可按自定义序列、拼音或中文笔画排序。排序条件以原生 XLSX 字段保存，重开后可从界面或 AI 共用命令重新应用。

- Expand the table style gallery with twelve presets and reusable custom themes. Fit text in PDF and image exports, and download images for all visible worksheets as a ZIP.

  表格样式新增 12 套内置主题和可复用的自定义主题。PDF 和图片导出可适应文字，全部可见工作表的图片可打包下载。

- Format selected characters within one spreadsheet cell from the formula bar or the in-cell editor. Use `formatCellText` through the existing workbook commands, with character formats retained through undo, XLSX import and export. Stored text opens without a synthetic apostrophe.

  支持在公式栏或单元格内为所选字符设置格式，也可通过现有工作簿命令 `formatCellText` 修改。字符格式随撤销及 XLSX 导入导出保留。双击编辑直接显示已保存的文本。

- Add a headless workbook SDK with atomic cell edits, undo and redo, native range queries, and an optional Univer calculation adapter. The AI runtime exposes the workbook through the shared Document SDK's read, edit, and help tools.

  新增无界面工作簿 SDK，提供原子提交、撤销与重做、原生区域查询及可选的 Univer 计算适配器。AI runtime 通过 Document SDK 共用的读、写和帮助工具访问工作簿。

- Create native Excel tables from a range, then rename or resize supported tables while keeping associated formulas in sync. The workbook editor and assistant share reviewable edits, undo, room replay, and native XLSX export.

  支持从选区创建原生 Excel 表格，重命名或调整支持的表格范围，并同步更新相关公式。工作台和助手共用可审阅的编辑、撤销、房间重放和 XLSX 原生导出。

- Convert a native table to a regular range while preserving cell content and appearance. Dependent formulas keep working, and the same workbook command supports review, undo, collaboration and XLSX export.

  支持将原生表转换为普通区域，保留格内数据和外观并更新依赖公式。工作台和 AI 共用工作簿命令，支持审阅、撤销、协作和 XLSX 导出。

- Use linked series labels when both label forms are supplied and report staged chart changes. An invalid first workbook edit can be corrected in the same AI request, so a batch can still create charts on multiple worksheets together.

  图表系列同时提供文字名称和标题单元格时，使用单元格中的动态名称。AI 工具回执会显示暂存图表数量，首次写入参数有误时可在同一轮修正后提交多工作表图表。

- Create and refresh AI worksheet formulas using a configured model. Review each formula and text result before applying a batch that supports undo, collaboration, and XLSX round trips.

  使用已配置的模型创建或刷新工作簿 AI 函数。确认公式与结果后批量写入，支持撤销、协作和 XLSX 往返。

- Let the workbook assistant read A1 ranges directly on the captured worksheet or an explicitly identified worksheet. Provide reusable workbook targets and concise model tool definitions while validating the full native schemas. Allow the assistant to correct invalid command parameters before staged edits are submitted for review.

  工作簿助手可在发问时捕获的工作表或明确指定的工作表上直接读取 A1 区域。返回可用于后续编辑的目标，模型工具按需获取完整参数，执行时校验原生参数。助手可在暂存编辑送审前修正错误的命令参数。

- Generate native Excel formulas from the formula ribbon. Select reference data and an output range, review the actual calculated results, and apply or undo the suggested formulas together.

  工作簿公式区支持 AI 写公式。选择参考数据与写入范围，核对实际计算结果后再写入。生成的原生公式可以一次撤销。

- Group and collapse worksheet rows and columns, with nested display levels, independent row visibility, history, collaboration and native XLSX outlines. The data ribbon, heading menus and AI tools use the same workbook commands.

  支持行列分组、嵌套折叠和分级显示，保留独立的行列隐藏状态，并接通撤销、协作和原生 XLSX 大纲。数据功能区、行列标题菜单和 AI 使用同一套工作簿命令。

- Insert and delete whole worksheet rows and columns in one reversible transaction. Relocate local formulas, authored styles, and native XLSX layout records. The workbook toolbar and shared AI commands use the same structural history.

  在一次可撤销的事务里插入和删除工作表整行整列，更新本地公式引用、单元格格式和原生 XLSX 版式。表格工具栏和中央 AI 命令共用结构历史。

- Switch a shared workbook between automatic and manual calculation. Manual calculation retains prior formula values during input edits and evaluates newly written formulas once. Pending values, the calculation mode and the results of switching back to automatic persist through collaboration, undo and XLSX.

  支持在工作簿中切换自动与手动计算。手动模式下保留已有公式结果，并对新增公式求值一次。待重算状态、计算模式和切回自动时的计算结果随协作、撤销和 XLSX 保存。

- Apply cell formatting through the workbook command and history. Render and save native XLSX styles for values, formulas and blank cells. The shared AI tools can inspect and review formatting.

  通过工作簿命令与历史设置单元格格式。值、公式及空白格的样式随网格显示和原生 XLSX 保存。中央 AI 工具可读取和审阅格式。

- Support authored web, email, and worksheet links from the workbook editor and SDK. Keep link targets independent of the original cell values, preserve links through typed clipboard transfers and collaboration, and import and export native XLSX hyperlinks.

  支持在工作台和 SDK 中编辑网页、邮件及工作簿内部链接。链接目标可独立于格值调整，随工作簿剪贴板及共编同步，并按原生格式导入和导出 XLSX。

- Support local PNG and JPEG cell values and sparse image columns. Share media through workbook history and collaboration, reuse image references in the workbook SDK, and save supported pictures as native XLSX values. Preserve changes to styled characters when saving an existing XLSX.

  支持 PNG、JPEG 格内图片值和稀疏图片列。图片媒体可随工作簿历史及共编同步，工作簿 SDK 可复用已有资源，支持的图片写入原生 XLSX。保存已有 XLSX 时保留局部字符样式修改。

- Insert Boolean checkboxes in selected cells or configure them from a column's starting row, with undo, XLSX round-tripping, collaboration, and AI review.

  支持在选区插入布尔复选框，或从列标右键指定复选框的开始行，并接入撤销、XLSX 保存重开、协作及 AI 审阅。

- Use colors from supported conditional formatting rules in filter palettes, row sorting, personal filters, and AI workbook reads. Preserve the applied row visibility and conditional rules through XLSX round trips.

  颜色筛选、行排序、个人筛选和 AI 读表支持已映射的条件格式颜色。XLSX 保存重开保留条件规则和上次应用后的行可见性。

- Create and edit conditional data bars with numeric thresholds, signed colors, axis positions, and optional value labels. Review AI changes through the same workbook command. Keep supported rules editable after exporting and reopening XLSX.

  支持创建和编辑条件格式数据条，配置数值阈值、正负色、坐标轴和数值显示。AI 通过同一工作簿命令提交审阅。导出并重开 XLSX 后，仍可编辑已支持的规则。

- Add editable conditional formatting rules and duplicate-frequency reports. The workbook, grid, and AI tools share rule commands and history. XLSX files store native differential styles and charts.

  新增可编辑的条件格式规则与重复次数报表。工作簿、网格与 AI 工具共用命令和历史。XLSX 保存原生差异样式与图表。

- Add typed workbook previews and commands for duplicate removal, text-to-columns, and numeric text conversion. Keep native formulas and styles on moved rows, require confirmation for populated split destinations, and preserve numeric text beyond Excel's precision.

  新增删除重复项、分列和文本转数值的工作簿预览和命令。移动行保留原生公式及样式，分列替换已有内容须确认，超出 Excel 精度的数字文本可保留。

- Add native worksheet data validation with typed dropdowns, input prompts, and explicit confirmation of advisory warnings. Rules share the workbook transaction, history, and AI command catalog and round-trip through supported XLSX files.

  新增原生工作表数据有效性、保留数据类型的格内下拉、输入提示及可确认的错误警告。规则与 AI 共用工作簿命令、事务和历史，并支持常规 XLSX 保存重开。

- Add workbook and worksheet defined names for absolute ranges and constants. Names can be located, used in formulas, edited in one transaction, shared, and preserved in native XLSX files.

  新增工作簿和工作表的绝对区域名称与常量名称，支持定位、公式引用、事务编辑、协作及原生 XLSX 保存。

- Replace a dragged fill with example-based or reviewed model results. Preserve original destination content and keep the final result in a single undo action in local and shared workbooks.

  拖动填充后可按样例续填，或保留审阅后的模型结果。保留原有目标内容，本地和协作工作簿中的最终结果可一次撤销。

- Support ordered multi-selection and colored labels in worksheet dropdown lists. Preserve the settings through undo, collaboration, and XLSX reopen, and show both options in AI edit review.

  支持依点击顺序录入的下拉多选和带颜色的选项标签。设置随撤销、协作和 XLSX 重开保留，并在 AI 审阅中展示。

- Calculate dynamic array formulas as a single authored cell with derived results. Publish the same array and dependent values through the grid, collaboration, history and native XLSX. AI can inspect derived values in a private draft and review the affected ranges before publishing.

  支持在单个源单元格输入动态数组公式，让网格、协作、撤销和 XLSX 共用同一轮数组及依赖结果。AI 可读取草稿中的派生值，并在审批前展示受影响的范围。

- Export applied filter results as visible rows, grouped worksheets, counts and shares, or a native count chart. Save results to new worksheets or download separate XLSX files. The workbook assistant uses the same preview and worksheet command.

  表头筛选可导出已应用的可见记录、分类记录、计数和占比，或附原生计数图表。结果可生成新工作表或下载独立 XLSX。工作簿助手使用同一预览和工作表命令。

- Insert local PNG and JPEG pictures above worksheet cells, then drag, resize, or delete them. Save supported pictures as native XLSX drawings and review picture edits made by the AI assistant with the same workbook history and permissions.

  支持在工作表上插入本地 PNG 与 JPEG 浮动图片，并拖动、缩放或删除。支持的图片以原生 XLSX 绘图保存。助手修改图片可按工作簿权限审阅，也可撤销和重做。

- Insert worksheet shapes and multiline text boxes, then edit, move, resize, or delete them. Supported drawings save as native XLSX and export as vectors in PDF. The assistant uses the same workbook commands, approvals, and undo history.

  支持插入工作表形状和多行文本框，并编辑、移动、缩放或删除。支持的绘图以原生 XLSX 保存，并以向量输出到 PDF。助手与手工操作共用工作簿命令、审阅和撤销记录。

- Create and edit formula-based conditional formats in the sheet editor and through the workbook SDK. Rules update with calculated values, follow copied references, and round-trip through supported XLSX files.

  支持在工作台和工作簿 SDK 中创建与编辑自定义公式条件格式。规则随计算值更新，复制时平移相对引用，并可在受支持的 XLSX 中保存重开。

- Trace direct formula precedents and dependents from the workbook calculation at a known revision. The formula ribbon and the assistant use the same paginated query across worksheets. Locate referenced cells and follow formulas through the dependency graph.

  按工作簿的计算修订追踪公式的直接引用和从属公式。公式工具栏和助手共用分页查询，支持跨表定位，并从列表里的公式格继续追踪。

- Apply custom formula validation to a worksheet range with relative references. Validate typed, pasted, and AI-authored inputs against the same candidate workbook, and save rules in native XLSX.

  支持对工作表范围设置带相对引用的自定义公式校验。输入、粘贴和 AI 编辑根据同一候选工作簿校验，规则随原生 XLSX 保存。

- Extract fields from free-form worksheet text and verify the original row before writing typed values. Stage the exact checked split from its preview, with field names and dates visible in approval.

  AI 分列支持从自由文本中提取字段，逐行核对原文并写入有类型的单元格。可直接提交已验证的预览，审批显示列名和实际日期。

- Configure workbook iteration, its round limit, and convergence threshold through the native formula engine. The formula ribbon and assistant share a reversible workbook command. Collaboration synchronizes the settings, and XLSX saves them with the calculated formula caches.

  通过原生公式引擎设置迭代计算、最大次数及误差。公式区与 AI 共用可撤销的工作簿命令，协作同步设置，XLSX 保存选项及计算缓存。

- Create editable linear forecasts from numeric periods or worksheet dates. Preview future values and regression metrics, review an AI proposal before publishing, and retain native formulas and an editable chart in XLSX.

  从数值期次或工作表日期生成可编辑的线性预测。可预览预测值和回归参数、审阅 AI 提案，并将原生公式和可编辑折线图保存到 XLSX。

- Insert or delete a selected rectangle from the cell context menu or Insert ribbon and shift its lanes. Preserve affected references, styles, rules and discussions through workbook history, collaboration and XLSX round trips.

  从单元格右键菜单或插入功能区局部插删，支持向下、右、上、左移动。受影响的引用、样式、规则和评论随工作簿历史、协作与 XLSX 保存重开恢复。

- Merge and split worksheet cells through reversible workbook commands. Keep formula references, editable anchors, explicit confirmation, grid projection, AI review, and native XLSX merge ranges consistent.

  通过可撤销的工作簿命令合并和拆分单元格。同步处理公式引用、格内编辑、覆盖确认、网格显示、AI 审阅及原生 XLSX 合并范围。

- Filter worksheet and native table rows by no fill or multiple cell colors. Shared and personal filters use the same color criteria, and the workbook assistant can prepare them for review. Read WPS web color selections and retain QuireKit selections on XLSX reopen.

  普通区域和原生表支持筛选无填充及多种单元格颜色。共享和个人筛选共用颜色条件，工作簿助手也可提交条件供审阅。读取 WPS 网页版保存的颜色筛选，QuireKit 重开 XLSX 时恢复完整选项。

- Create and edit range-bound worksheet charts through the shared workbook commands. Keep chart placement, data sources, formula values, AI review, and undo consistent when saving and reopening supported XLSX files.

  通过统一工作簿命令创建和编辑绑定单元格区域的图表。图表位置、数据源、公式值、AI 审阅及撤销使用同一套工作簿事务，受支持的图表可保存为原生 XLSX 并重新打开。

- Review and highlight invalid mobile and citizen ID numbers. Extract a birth date, age, sex, or recorded administrative division into a native adjacent worksheet column with the same transactional commands in the workbench and AI. Preserve long identifiers and numeric text beyond Excel precision during entry and plain-text paste.

  预览并高亮错误手机号和身份证号码。可提取出生日期、周岁、性别或登记区划到相邻新列，工作台与 AI 共用可撤销的事务。键入或粘贴时保留长编号和超出 Excel 精度的数值文本。

- Configure automatic or custom subtotals on the row and column fields of a native PivotTable. The workbench and assistant share the same undoable command, and ordinary XLSX layouts preserve their subtotals and cached results.

  原生数据透视表支持分别为行、列字段配置自动或自定义小计。工作台和助手共用可撤销的命令，普通 XLSX 保存后可恢复小计配置及缓存结果。

- Create and refresh worksheet-range PivotTables with ordered fields, report filters, and native XLSX output. The ribbon and central AI tools share undoable commands and collaborative publication.

  新增工作表区域的数据透视表，支持字段排序、报表筛选、刷新和原生 XLSX 保存。功能区与 AI 共用可撤销并支持协作同步的命令。

- Check English spelling offline or use a configured model to proofread Chinese and English worksheet text. Review exact replacements and apply them together as one reversible workbook edit while preserving surrounding character formatting.

  支持离线英文拼写检查，也可使用已配置的模型校对工作表中的中英文文本。逐项核对更正后整批写入，可一次撤销，并保留前后文字的字符样式。

- Preview and remove ordinary spaces from selected text, or store current formula results as typed values, including complete dynamic arrays. Workbook editing and AI review use the same commands.

  预览并删除选区文本中的普通空格，或将当前公式结果保存为原生类型的值，支持完整选中的动态数组。表格编辑和 AI 审阅共用工作簿命令。

- Add one discussion to a selected worksheet range from the context menu or ribbon. Keep its full scope in comment navigation, collaboration, assistant review and XLSX round trips.

  支持从右键菜单和功能区为完整选区添加一条评论。定位、协作、助手审批及 XLSX 重开均使用完整评论范围。

- Recalculate the entire workbook or a single worksheet from the formula ribbon, the keyboard, or the assistant. The same calculated results are used for approval, undo, collaboration, and reopening a saved XLSX file.

  可从公式区、快捷键和 AI 重新计算整本工作簿或当前工作表。审批、撤销、协作和重新打开 XLSX 使用同一轮公式计算结果。

- Add exact-key reconciliation for a primary table and a transaction ledger. Preview matches, duplicates, exceptions and currency totals. The workbook command generates two linked worksheets with portable formulas, source navigation and one approval and undo. Include a bounded list of visible worksheet identities in the assistant request context.

  新增主表与流水表的按键对账。可预览匹配、重复、异常与分币种汇总，生成带普通 Excel 公式和来源链接的两张工作表，并整笔审批和撤销。助手请求提供有限数量的可见工作表名称和身份。

- Save the source ranges and settings of generated merged worksheets. Refresh a saved merge with a preview of the cells it will replace or clear, and retain the configuration when reopening the XLSX.

  合并生成的工作表保存来源范围和设置。重新合并时可以预览将替换及清除的单元格，保存为 XLSX 后重新打开仍可使用原配置。

- Add editable row heights, column widths, and manual visibility with workbook history, XLSX round-tripping, collaboration, and AI review.

  支持设置行高与列宽、手工隐藏与恢复，并接入工作簿撤销、XLSX 保存重开、协作及 AI 审阅。

- Workbook-wide commands have an explicit `"workbook"` target in the toolbar, native edit API, collaboration, and AI. Iteration settings can be reviewed and applied without an active cell address.

  工具栏、工作簿 API、协作与 AI 使用显式 `"workbook"` 目标执行整簿命令。没有活动单元格时也可审阅并应用迭代设置。

- Add selective paste for values, formulas, formats, number formats, conditional formatting, transposition, and visible rows. Translate copied references and publish the input and format changes in one undoable workbook revision.

  补齐值、公式、格式、值和数字格式、条件格式、转置及可见行的选择性粘贴。复制公式按目标位置平移引用，输入和格式在同一次工作簿修订中提交与撤销。

- Support direct literal values and formulas for single-cell `setCells` targets. The formula bar and workbook assistant use the same command for recalculation, review and undo.

  `setCells` 支持对单格直接写入字面值或公式。公式栏与工作簿助手共用该命令及重算、审批和撤销事务。

- Sort regular worksheet ranges by multiple keys and apply ordinary column filters through the shared workbook commands. Keep formulas, formatting, row visibility, and undo consistent across the grid, AI review, and supported native XLSX files.

  通过统一的工作簿命令对普通区域执行多键排序和列筛选。网格、AI 审阅和受支持的原生 XLSX 共用公式、样式、行可见性与撤销能力。

- Reference the live output of a dynamic array with A1# in formulas and defined names. Keep the references intact when editing worksheets, sharing changes, undoing an edit or saving to XLSX. Workbook AI can review the calculated result and identify formula-like literal text.

  公式和定义名称支持用 A1# 引用动态数组当前的结果区。引用随工作表编辑、协作、撤销和 XLSX 保存保留。工作簿 AI 可审阅计算结果，并识别看似公式的字面文本。

- Stage and recalculate successive edits in a local workbook assistant request. Read proposed results during the turn, then review, apply, and undo the combined edit as a single transaction.

  本地工作簿助手可在一轮任务中连续暂存修改并重算。助手能读取候选结果后继续操作，整批改动一次审阅、提交和撤销。

- Add native commands to split worksheet data by typed values and combine ranges by column position or title. Share previews and reviewed edits with the workbook AI tools. Export independent typed data copies, including ZIP archives of separate XLSX workbooks.

  新增按原始类型和值拆分工作表数据、按列位置或标题合并区域的原生命令。工作簿 AI 共用预览与审阅流程，数据副本可导出为独立 XLSX 或打包为 ZIP。

- Add automatic delimiter detection, labelled text extraction, and an AI Text to Columns workflow with a checked output range and a native split review.

  分列新增分隔符自动识别、按标签提取字段和 AI 分列。AI 分列使用确认的输出范围，调用原生分列预览并在写入前提交审阅。

- Extract unique displayed values from a workbook selection into a new worksheet. The worksheet editor and AI use the same format-aware preview, write, and undo.

  将选区里的唯一显示值提取到新工作表。工作台与 AI 共用遵循单元格数字格式的预览、写入和撤销。

- Add, duplicate, rename, reorder, and delete worksheets through one reversible workbook command catalog. Maintain local formula references, the active grid selection, and supported native XLSX parts, and review worksheet changes through the shared AI tools.

  工作簿的统一可撤销命令支持新建、复制、重命名、调序和删除工作表，维护本地公式引用、网格选区与受支持的原生 XLSX 部件，并通过中央 AI 工具审阅工作表变更。

- Save worksheet zoom, gridlines, row and column headings, and leading frozen panes through the shared workbook command. Keep these settings consistent in the grid, AI review, undo, and supported XLSX files.

  通过统一工作簿命令保存工作表缩放、网格线、行列标和冻结窗格。网格、AI 审阅、撤销和受支持的 XLSX 使用同一套设置。

- Filter worksheet lists by criteria ranges, remove duplicate records, or copy matches with an exact destination preview. Preserve independent manual hiding across XLSX reopen. The assistant can preview and approve filtering and copying together using recalculated workbook results.

  工作表可按条件区域筛选、保留不重复记录，或预览实际写入范围后复制结果。XLSX 重开保留独立的手工隐藏。助手可以基于工作簿重算结果预览筛选与复制，并在一次审批中提交。

- Open scoped AI fill and data analysis from the worksheet Data ribbon. Review proposed values for empty cells before publishing one undoable edit, and analyze a captured range using native filters and aggregates with a locatable source.

  从工作表数据页发起 AI 填充和选区数据分析。审阅空格的填充值后一次写入并可撤销。分析使用选定范围、原生筛选和聚合，提供可定位的来源。

- Move entire rows or columns by dragging the selection border or entering a destination in the heading menu. Preserve formulas, styles, dimensions, and undo through the workbook transaction, including AI review, shared editing, and XLSX round trips.

  支持拖动选区边缘移动整行或整列，也可从行列标菜单输入目标。公式、样式、尺寸和撤销由同一工作簿事务维护，适用于 AI 审阅、协作编辑及 XLSX 保存重开。

- Create and edit native two- and three-color scales with fixed values, percent or percentile thresholds. Preserve the computed fills in the grid, color filters, sorting and worksheet output, with reviewable AI edits and native XLSX round trips.

  支持创建和编辑原生双色与三色色阶，可设置固定数值、百分比或百分位。网格、按颜色筛选和排序及工作表输出共用取色，支持 AI 审阅与 XLSX 保存重开。

- Classify worksheet values with conditional icon sets. Edit thresholds, comparison operators, icon order and value visibility. Share the same result across the worksheet, exported images and PDFs, AI review, and native XLSX files.

  使用图标集对工作表数值分档，支持编辑阈值、比较方式、图标次序及数值显示。工作表、图片与 PDF 输出共用分档结果，并支持 AI 审阅及原生 XLSX 保存重开。

- Use worksheet formulas as numeric thresholds in data bars and color scales. The grid, color filtering and worksheet output follow published calculation results. Edit thresholds in the rule manager, review AI edits, and retain the formulas in XLSX.

  数据条和色阶可使用工作表公式作为数值阈值。网格、按颜色筛选及工作表输出随工作簿重算更新，支持在规则管理器编辑、审阅 AI 修改及通过 XLSX 保存重开。

- Attach worksheet connector endpoints to native shape connection sites. Bound endpoints follow moving, resizing, and rotating shapes. Bindings travel through workbook history, collaboration, AI review, exports, and native XLSX.

  工作表连接符的端点可以吸附到图形连接点，随图形移动、缩放和旋转。连接关系参与撤销、协作、AI 审阅、导出和原生 XLSX 保存。

- Add editable worksheet lines and connectors with directional end markers, drag handles and native XLSX round-tripping. Their appearance and position also carry through image and PDF output, collaboration, undo and AI review.

  支持在工作表内插入、编辑和保存带端点标记的直线、肘形和曲线连接符。端点与折弯手柄可拖动，绘图支持图片和 PDF 输出、协作同步、撤销及 AI 审阅。

- Rotate worksheet shapes, text boxes and floating pictures around their centers. Preserve the angle in workbook history, collaboration, XLSX and visual exports, and expose it to the assistant through the same workbook commands.

  支持形状、文本框和浮动图片绕中心旋转。工作簿历史、协作、XLSX 和视觉导出保留角度，助手通过相同的工作簿命令读写角度。

- Fill blank worksheet cells from existing examples. Review inferred rules and typed results from the Data ribbon, Ctrl/Command+E, or the shared workbook assistant before applying a single undoable edit.

  从已有样例推导规律并填充工作表中的空格。可从数据功能区、Ctrl/Command+E 或工作簿助手预览规则及结果，确认后作为一次可撤销的编辑提交。

- Include records after blank rows in an ordinary worksheet filter and extend its range as data is entered. Keep the current filter criteria and hidden rows until the filter is reapplied. Save the setting in XLSX and let the workbook assistant propose the same change for review.

  普通筛选可以纳入空行后面的记录，随录入扩展范围，并在重新应用前保留现有条件和隐藏行。XLSX 保存跟随设置，工作簿助手也可提交同样的变更供审阅。

- Use Excel row formulas in advanced filter criteria. Preview, apply, reapply and copy matches through the same workbook calculation. The workbench and assistant use the same review and undo behavior.

  高级筛选支持按 Excel 规则逐行试算公式条件。预览、应用、重新应用和复制共用工作簿计算，工作台与助手沿用同一审阅和撤销流程。

- Sort column records from left to right by one or more worksheet rows. The Data dialog and AI share the same command, with color keys, relative formulas, preserved hidden columns, undo, collaboration, and XLSX round trips.

  普通区域可按一个或多个工作表行从左到右排序。数据对话框和 AI 共用工作簿命令，支持颜色、相对公式、隐列原位保留、撤销、协作和 XLSX 保存重开。

- Filter records by one or more displayed conditional icons, including cells without an icon. Use the same icons for quick or multilevel sorting, workbook tools, and native XLSX round trips.

  支持按一个或多个条件格式图标筛选记录，也可筛选无图标的单元格。表头快速排序、多级排序、AI 工具和 XLSX 保存重开使用同一图标身份。

- Locate all or matching worksheet validation rules, edit exact multi-area selections, and update or clear matching rules together with relative references, permission checks, and undo.

  工作表可定位全部或相同的数据有效性规则，编辑不连续的精确选区，并一次修改或清除相同规则。相对引用按目标位置平移，改动受权限检查并可撤销。

- Let cell hyperlinks target workbook and worksheet defined names and preserve them as native XLSX destinations. The worksheet ribbon also inserts symbols into the active cell draft at the caret or character selection.

  单元格链接可指向工作簿和工作表的定义名称，并按原生 XLSX 目标保存。工作表的插入功能区可从符号面板向当前草稿的光标或字符选区插入符号。

- Save named worksheet filter views for ordinary ranges and native tables. Workbook readers can open these views independently, while authorized editors and assistants share the same reversible commands. Preserve the definitions in XLSX.

  支持为普通筛选区域和原生表保存命名工作表视图。成员可各自切换，拥有权限的编辑者和 AI 共用可撤销命令。命名定义随 XLSX 保存和重开。

- Edit worksheet page breaks, headers, footers, and starting page numbers from print settings or through the workbook assistant. Keep them across XLSX saves and use the same pagination in preview and PDF.

  通过打印设置或工作簿助手编辑手工分页符、页眉页脚和起始页码。XLSX 保存时保留这些配置，预览和 PDF 共用同一份分页结果。

- Save worksheet print areas, repeated titles, and physical page settings in XLSX. Use the saved layout for PDF preview and export, with shared undoable commands for the workbench and assistant.

  将工作表的打印区域、重复标题和页面参数保存到 XLSX。PDF 预览与导出可使用已保存的设置，工作台与助手共用支持撤销的命令。

- Support relative and mixed range references in worksheet dropdowns across editing, validation, row copies, collaboration and native XLSX.

  工作表下拉列表支持相对和混合引用。同一规则按目标格解析选项，支持录入校验、复制行列、协作及原生 XLSX 往返。

- Save ordinary worksheet and AutoFilter sort criteria in XLSX files. Reopen, edit or reapply the saved criteria through the workbench or AI using the same undoable workbook commands. Shared workbooks synchronize criteria along with record changes.

  在 XLSX 中保存普通工作表和筛选区域的排序条件。重开后可在工作台修改或重新应用，AI 使用同一组可撤销的工作簿命令。协作会话同步排序条件和记录的变化。

- Find cells by meaning in the selection, current worksheet, or workbook. AI search sends visible display values to the chosen model and locates the matching cells without changing the workbook.

  支持按含义查找选区、当前工作表或整个工作簿中的单元格。AI 查找将可见单元格的显示值发送给所选模型，可直接定位匹配的单元格，全程只读。

- Highlight cells that contain, exclude, start with, or end with text. Compare against literal text or the result of a worksheet formula. Edit and review these rules in the workbench, filter by the resulting colors, and retain the rules in XLSX.

  按文本包含、不包含、开头或结尾高亮单元格，比较值可直接输入文字或使用工作表公式。工作台支持编辑、AI 审阅和按命中颜色筛选，保存为 XLSX 后可重新打开规则。

- Preserve native worksheet visibility on XLSX open and save. Add reversible hide and unhide commands to worksheet tabs and the workbook assistant, with synchronized visibility in shared sessions.

  打开和保存 XLSX 时保留原生工作表可见性。工作表标签和工作簿 AI 助手支持可撤销的隐藏与恢复命令，共享会话同步可见状态。

- Apply text or local image watermarks to a worksheet or the whole workbook. The repeating background supports undo, live collaboration and native XLSX round trips. The workbook assistant can reuse or remove existing watermarks through the same commands.

  支持对当前工作表或整个工作簿应用文字和本地图片水印。平铺背景支持撤销、实时协作及原生 XLSX 往返。工作簿助手可以通过同一组命令复用或移除已有水印。

- Edit data in supported native XLSX tables while preserving their definitions. Structured references recalculate after edits, and the workbook assistant can discover the table and its exact column names before staging a formula.

  支持编辑普通 XLSX 原生表的数据并保留表定义。修改后重算结构化引用，工作簿助手可查询表名和准确的列标题，再暂存引用公式供审阅。

## 0.2.1

## 0.2.0

### Patch Changes

- Splitting or merging sections no longer makes the list of an AI edit's changes show every later paragraph as changed; body paragraphs are matched across sections and the section change is listed with the document settings.

  分节或合并节后，AI 修改清单不再把其后每个段落都显示为改动；正文段落跨节配对，节的变化在文档设置里列出。

- The list of changes an AI edit made no longer counts every later text box, note or comment as changed when one is inserted before them; stories are matched by their id instead of their numbered titles.

  AI 修改清单不再因为在前面插入了一个文本框、注释或批注，就把其后的每一个都算作改动；故事按自身 ID 配对，而不按会随顺序变化的编号标题。

- Hosts can let the document assistant hand independent parts of a large job to helpers that work on the document at the same time, with `maxHelpers` from 2 to 4; each helper is its own conversation with the same model and document request, and the chat shows the call as working on parts in parallel. The presentation assistant keeps them off for now, because the model service it was measured with serves one request of an account at a time. Slides added after the same slide in one edit now keep the order they were written in.

  宿主可以用 `maxHelpers`（2–4）让文档助手把大任务里彼此独立的部分交给几位助手同时完成；每位助手是一条独立对话，使用同一个模型和同一个文档请求，聊天面板显示为“分组同时处理”。演示文稿助手暂不开启，因为实测所用的模型服务对同一账号一次只处理一个请求。同一次编辑里在同一页后连续加页，现在按书写顺序排列。

- After a presentation edit, the result restates the deck's brief, storyline, design language and picture note only when the edit changed them, so a long request no longer repeats them in every result.

  演示文稿编辑结果只在本次修改改变了简报、故事线、设计语言或配图说明时才重述它们，长请求不再在每次结果里重复这些内容。

- The AI runtime adds a slide engine at `@quirekit/ai-runtime/slides`. Presentation editors connect through a small document port and describe their own commands; the model reads slides, shapes, tables and chart data with stable ids, and changes them with the same `document_read`, `document_edit` and `document_help` tools, approval reviews and chat panel as the other editors.

  AI 运行时新增幻灯片引擎 `@quirekit/ai-runtime/slides`。演示文稿编辑器通过一个文档端口接入并自行描述命令；模型以稳定的 ID 读取幻灯片、形状、表格和图表数据，并沿用与其他编辑器相同的 `document_read`、`document_edit`、`document_help` 工具、审阅流程和聊天面板进行修改。

- Let people steer a running AI request, branch a conversation from an answer, compact a long conversation and pick skills with `/`. A message sent while the assistant is working is read by the model before its next step; a branched conversation keeps the model's memory up to that answer; failures name rate limits and an exceeded context and offer another model or compacting.

  AI 对话支持插话、从回答分出新对话、压缩对话记录，以及输入 `/` 选用技能。生成中发出的话，模型在下一步前会读到；分支出的对话保留到该回答为止的模型记忆；请求失败时区分限流与上下文超长，并提供换模型或压缩。

- A partly failed AI edit whose other changes were written while the model was still writing now shows as partly applied instead of "document unchanged", and format, delete and move operations accept a single `block`.

  AI 修改部分失败、但其余修改已在模型生成时写入的，对话里显示“已写入部分修改”，不再误报“文档未修改”；格式、删除与移动操作也接受单个 `block`。

- The AI assistant can change text case, add or remove phonetic guides, set drop caps with their lines, font and distance, and read, create, change and apply character styles by name.

  AI 助手可以更改大小写、添加或删除拼音指南、按行数、字体和距离设置首字下沉，并按名称读取、新建、修改和套用字符样式。

- Report whether an approved text edit was committed. If the source changed during review, expire the preview and show that the proposed edit was not applied.

  文字修改实际写入后才显示已批准。文档在审阅期间更新时，预览显示已失效，助手说明这次修改未写入。

- Creating a presentation with the assistant now runs in stages without review cards. A request on an empty deck, or one sent to build a confirmed storyline, applies its edits at once, and the deck from before the build can be restored from the storyline view. Editing a built storyline and building again asks only for the changed, added or removed slides. When the look is still open, the assistant offers two or three design directions with sample slides drawn from the deck's own content in a new directions view, where the person picks one or describes the feeling they want; picking one later redraws the whole deck in it. Slides and selected objects gain "ask AI" entries in their menus and an "AI" button on the selection toolbar that opens an in-place request box, and a slide can be redrawn in another layout from its menu. The document panel reports when a request starts and ends.

  用助手新建演示文稿改为分阶段进行，不再出审批卡片。空白稿件上的请求、以及确认故事线后发出的生成请求，修改会直接写入；故事线视图可以退回到生成前的稿件。成稿后改故事线再生成，只重做改动、新增或删除的页。样子还没定时，助手会先在新的“设计方向”视图里给出两三个方向，每个方向都用稿件自己的内容画了样张，用户可以选一个，或者描述想要的感觉；成稿后再选方向会按它整套重画。幻灯片和选中对象的右键菜单新增让 AI 修改的入口，选区工具条上有“AI”按钮，可在原地输入要求；也可以从右键菜单让 AI 重做某一页的版式。文档面板会通知请求的开始和结束。

- The presentation assistant lays slides out from a component library. drawSlide takes a component object that lays out one of twelve components from its content in a frame: a cover title group, a content page header, a quote, a card grid, key figures, steps, a timeline, an agenda, a comparison, and mocked-up emails, phone chats and browser pages. Components follow the deck's component skin, which the design language records and each style card defaults (corner rounding, depth, card fill, badge shape, header, byline and numbering), so cards, badges and headers match across the deck; they pick a colour that stands out on the page they sit on, shrink cards to their content and start text large. A new component-library skill describes them, and the deck view lists the skin.

  演示文稿助手改为用组件库排版。drawSlide 新增 component 对象，按内容在一个框里排出 12 种组件之一：封面标题组、内容页标题区、引言块、卡片组、指标组、步骤、时间轴、目录、对比栏，以及模拟邮件、模拟手机聊天和模拟网页。组件按整套稿件的组件皮肤绘制，皮肤记在设计语言里，每张风格卡给出默认值（圆角、层次、卡片底、徽章形状、页眉、落款和编号写法），整套卡片、徽章和页眉因此一致；组件会按所在页面选出醒目的颜色，卡片按内容收缩，字号从大往小适配。新增“组件库”技能说明用法，读稿视图会列出组件皮肤。

- Decks can carry a brief. `setBrief` records what a deck is for, who watches, whether it is spoken or read, how long and where it is seen in the file's custom document properties, which office-kit now reads and writes. The assistant's deck view names the brief first, and design notes judge word counts and type sizes against it.

  稿件可以记录简报：`setBrief` 把用途、观众、讲还是读、时长和观看场合写进文件的自定义文档属性（office-kit 新增自定义属性读写）。助手的读稿视图开头列出简报，设计提示按简报判断字数和字号。

- A new presentation now starts from a storyline. Given only a topic, the presentation assistant writes a draft storyline into the file and asks at most three questions; the storyline view opens on its own, where each slide's point and proof can be edited, reordered, added or removed, and confirming it has the assistant build the slides in that order, with missing facts left as marked placeholders. Composed slides number themselves with a slide number field, the takeaway bar is used only where the title does not already say the point, and style covers no longer carry fixed pictures such as a moon or a plant.

  新建演示文稿改为从故事线开始。只给主题时，演示文稿助手先把草稿故事线写进文件并最多问三个问题；故事线视图会自动打开，可以修改每页的结论与证明方式、调整顺序、增删页，确认后助手按故事线顺序成稿，缺少的事实留作标明的占位。排版生成的页面用页码域编号，结论条只用在标题没有说出结论的页上，风格封面不再带月亮、植物这类写死的图形。

- The presentation assistant now generates pictures by default whenever the page is connected to Alibaba Cloud Model Studio (Qwen): the same key reaches the Qwen-Image picture model, called straight from the page, and each picture is downloaded as soon as it is made. Hosts can still pass their own picture source, or `false` to turn pictures off. Without a picture model, the deck view tells the assistant so, and it tells the user before building a deck that needs characters or scenes. Decks for young children and story lessons now use bright illustration styles with the story's characters drawn on the cover and on every story page, and the chalkboard style is no longer offered for them.

  演示文稿助手现在只要连接了阿里云百炼（通义千问），就默认生成图片：用同一个密钥在页面里直接调用通义的 Qwen-Image 生图模型，图片生成后立即下载。宿主仍可传入自己的生图来源，或传 `false` 关闭生图。没有生图模型时，读稿视图会告诉助手，助手在做需要角色或场景的稿件前先提醒用户。给低龄儿童的课件和讲故事的课件改用明亮的插画风格，封面和每个情节页都画出故事主角，不再为它们推荐黑板风格。

- The presentation assistant now designs from the kind of deck it is making. A design language must state its primary and page colours and what each kind of page sits on (cover, section, content, data, quote, closing), so content pages no longer default to near-white paper; colours derive relative to the page being light or dark. Slides can be drawn on a named kind of page and gain drop shadows, glows, soft edges and radial or fading gradients. The design skill is rewritten as a design brain: read the occasion, settle the storyline, take on the visual language of the deck's genre (civic talks, lessons, children, tech launches, business, finance, health, traditional culture, sales, academic, phone cards), direct each slide as one shot around a single visual focus, then review against a checklist; directions must differ in more than colour.

  演示文稿助手改为按稿件题材来设计。设计语言必须写明主色、页面色，以及封面、章节、内容、数据、引言、结尾各画在什么底上，内容页不再默认是米白纸面；其余颜色按页面明暗推出。画页面时可以指定页面类型，并可使用投影、发光、柔边、径向或渐隐渐变。设计技能重写为“设计大脑”：读场合、定故事线、按题材（机关单位宣讲、课堂、儿童、科技发布、商务、金融、医疗、国风、营销、学术、竖屏知识卡）定视觉语言、每页围绕一个视觉主角当一个镜头来画、最后按审稿清单自查；提出的设计方向不能只是换颜色。

- Slide review now checks three principles a deck keeps across slides: content painted in a colour outside the design language, a slide with more than five text sizes, and a content title sitting away from where the deck's other content titles sit. New deck measures profile how a deck looks (area-weighted colour bins, composition skeletons, page tones), score how different two decks look and how consistent one deck is with itself, for evaluating the style library.

  审稿新增三条整套稿件应守的原理：内容用了设计语言之外的颜色、一页字号超过五级、内容页标题偏离其他内容页的位置。新增整套稿件的风格测量：按面积加权的色彩分布、构图骨架和页面明暗，可以计算两套稿件的区分度和一套稿件的一致性，用于评测风格库。

- The presentation assistant now reviews its own design. The deck view and edit results list design notes next to layout problems: too many words, small or nearly invisible text, a title hardly larger than its body, edges that almost line up, crowded slides and the same composition three slides in a row. `composeSlide` takes up to two alternative compositions and keeps the one with the fewest problems, and a new `slide-exemplars` skill shows annotated good slides by purpose.

  演示文稿助手开始审自己的设计：读稿视图和编辑结果在版面问题旁列出设计提示，包括字数过多、字太小或几乎看不见、标题不比正文大、边缘差一点对齐、页面拥挤、连续三页同一构图。`composeSlide` 可以再给两种候选构图，由编辑器挑问题最少的一个；新增 `slide-exemplars` 技能，按页面用途提供带注解的好页面范例。

- The presentation assistant now designs every deck itself instead of filling a built-in style. It records a design language for the deck (colour roles derived from a leading colour with readable text contrast, typefaces, type sizes, margin, a recurring motif, rhythm and a way of moving) and draws each slide from objects it places: text, shapes, lines, charts and tables in the design's colour roles. The 26 built-in style packs, the style templates on the assistant's start page, `applyStyle` and `composeSlide` are removed. Design notes now flag drawn slides that repeat the same skeleton, and a design language can turn the page to 9:16.

  演示文稿助手改为自己为每份稿件做设计，不再套用内置风格。它先为稿件写下设计语言（由主色推出各颜色角色并保证文字对比度，以及字体、字号、页边距、母题、深浅节奏和动画方式），再逐页摆放文字、形状、线条、图表和表格来画页面，颜色都用设计语言里的角色。内置的 26 套风格包、助手开始页的风格模板、`applyStyle` 和 `composeSlide` 已移除。设计提示会指出连续几页骨架相同的问题，设计语言也可以把页面改成 9:16 竖版。

- The presentation assistant can now move and resize a unit of repeated items, or one item of it, as one box with setShapeBounds, keeping the shapes' places relative to each other. A command on a slide may leave the slide out when it adds a slide, which then goes at the end, or acts on every slide, such as animating the whole deck; a command that needs a slide says so when it is left out.

  演示文稿助手现在可以用 setShapeBounds 把一组重复条目或其中一个条目当作一个整体框来移动和缩放，各形状之间的相对位置不变。作用于单页的命令在新加一页时可以不写目标页，新页会加在最后；作用于全部页时（比如给整套加动画）也可以不写；需要目标页的命令没写时，会提示写明要作用的页。

- The presentation assistant can now put icons and pictures on the slides it draws. An icon object names any Lucide line icon and is drawn as an editable shape in the design language's colours. Hosts that pass a picture generator let the assistant place image objects with a description; once a request finishes, each placeholder is filled with the generated picture as its own undo step. Without a generator the assistant is told to show the idea with shapes, icons and the motif instead.

  演示文稿助手画的页面现在可以有图标和图片。图标对象可用任意 Lucide 线条图标，画成可编辑的形状，颜色跟随设计语言。宿主提供图片生成器时，助手可以放带描述的图片对象，请求结束后每个占位会被填上生成的图片，每张都能单独撤销；没有生成器时，助手会改用形状、图标和母题来表达。

- The presentation assistant can place objects on a page grid that follows the deck's margin and title size: twelve columns, a title band and a content band of six rows, with edges a picture can bleed on to; the deck view states the grid in centimetres. Cards gain a frameless variant with a rule on top and a highlighted card, and a row shares one text size; new components draw a bento grid, a two-by-two matrix, a pyramid or funnel and architecture tiers.

  演示文稿助手可以把对象放在按页边与标题字号推出的页面栅格上：12 栏、标题带与 6 行的内容带，图片可以向页边出血；读稿视图写明栅格的厘米值。卡片新增无底的顶部细线变体与重点卡，同一组字号一致；新增主次格子、四象限矩阵、金字塔与漏斗、分层架构四个组件。

- `applyMotion` leaves decoration without text, such as lines, dots and background shapes, on screen instead of giving each its own click, so a cover drawn full of decoration comes in at once. deepseek-flash is recognised as reading images, so it gets `slide_look`. In the deck view, title and subtitle placeholders keep their labels in the header, and empty placeholders keep their colon, ready for text.

  `applyMotion` 不再给没有文字的装饰（线条、圆点、背景图形）单独分配点击，它们一直留在屏幕上，画满装饰的封面会整页一次出现。deepseek-flash 被识别为能看图的模型，可以使用 `slide_look`。读稿视图里，页头中的标题、副标题占位符保留原标签，空占位符保留冒号，提示可以填写文字。

- Straight lines can be moved with `setShapeBounds`, and the new `moveShapes` command moves a shape, or every shape of a unit or item, by an offset, so the presentation assistant can shift a whole list or diagram. Review cards name deleted lines, pictures and other shapes by their kind instead of calling every shape a text box.

  `setShapeBounds` 现在可以移动直线；新增 `moveShapes` 命令，按偏移移动一个形状，或一个单元、单项里的全部形状，演示文稿助手可以整体平移列表或示意图。审阅卡片按形状种类命名删除的线条、图片等，不再一律写成文本框。

- Generated pictures now follow the deck: the prompt the host's generator receives adds the picture style of the deck's style card, its colours, the picture's shape and what no picture may show (text, watermarks, logos, flags, emblems and maps) to the designer's description, which the placeholder keeps. A design language can record a style of the deck's own, distilled from a reference picture, a template or a description when no style card fits, and the deck view lists it like a library card; the style library skill explains how to distil a reference without copying its layout, pictures, text or brand. The element library keeps only abstract elements (light, lines, textures and frames, 21 in all) in shades of one colour with finer lines; figures, clouds, lanterns, fireworks, skylines, confetti, leaves and blackboard frames are removed, and concrete pictures are left to the picture generator.

  生成图片现在跟着稿件走：宿主生成器收到的提示词，在设计者的画面描述之外加上风格卡的图片风格、稿件配色、横竖构图，以及任何图片都不能出现的内容（文字、水印、标志、国旗国徽与地图）；占位形状仍保留设计者原话。没有合适的风格卡时，设计语言可以记录从参考图、模板或描述提炼出的自定义风格卡，读稿视图像库里的卡一样列出它；风格库技能说明了如何只学风格、不照搬参考的版面、图片、文字与品牌。元素库只保留光、线、纹理和框这类抽象元素（共 21 个），改为同一色系的深浅、线条更细；扁平人物、祥云、灯笼、烟花、天际线、散落几何、枝叶和黑板边框已删除，具象画面交给图片生成。

- A new deck now starts from a plan the user confirms: when asked for a deck without its content, the presentation assistant asks what it would otherwise invent (the organization, the audience and length, what must be in it) and proposes a slide-by-slide outline before building; with an outline or a text given, it builds at once. It never invents names, figures or contact details and marks what is missing with placeholders. Evaluation tasks from scratch start from a new presentation, add a detailed outline, an article and a bare topic, and scores count the most clicks on a slide and the layout problems measured on the drawn page.

  从零做稿件改为先规划、经用户确认再动手：用户没给内容时，演示文稿助手先问清会被编造的信息（哪家机构、听众与时长、必须讲什么），并给出逐页大纲；用户给了大纲或全文就直接做。名称、数字、联系方式一律不编，缺的用占位标出。评测里的从零任务改为从新建演示文稿开始，新增详细大纲、短文生成、只给主题三类任务；打分加入单页最多点击数和页面实测的版面问题数。

- Described slide commands can mark themselves as planning: they record a plan or a choice beside the slides, such as a storyline, a brief or design directions, and a call made only of them applies without a review card. Confirming a storyline before the deck has a look now asks the assistant for design directions first.

  幻灯片的描述命令可以标记为“规划类”：它们只在幻灯片之外记录计划或选择，例如故事线、简报和设计方向，只含这类命令的修改不再出审批卡片。稿件还没定样子时，确认故事线会先让助手给出设计方向。

- The presentation assistant measures the samples of the design directions it offers and fixes their layout problems before the user chooses. Pictures generate while the assistant is still working, and looking at a slide waits for its pictures, so the assistant sees them with the text over them before it finishes. A picture placeholder drawn as decoration is now filled too.

  演示文稿助手会测量它给出的设计方向样张的版面，在用户挑选前改好问题。配图在助手工作期间就开始生成，看图时会等这一页的配图到位，助手结束前就能看到配图和文字叠在一起的效果。标成装饰的配图占位现在也会填上配图。

- The presentation assistant can look at slides. A model that takes image input gets the new `slide_look` tool, which shows up to four slides as the show draws them with what to judge (where the eye goes first, overlaps, balance of space, alignment, consistency with the deck), and is asked to look at the slides it changed before finishing. Document tools can now answer with pictures and declare it, so Agent adapters offer them only to models that see images. qwen3.7-plus is recognised as reading images.

  演示文稿助手可以看幻灯片了。能接收图片的模型会拿到新工具 `slide_look`：一次最多看 4 页，按放映效果画成图片，并附上评审要点（视线先落在哪里、有没有重叠、留白是否均衡、是否对齐、与整套是否一致）；系统说明要求结束前看一遍改过的页。文档工具的结果可以带图片并在描述里声明，编排层只把这类工具交给能看图的模型。qwen3.7-plus 被识别为能看图的模型。

- The presentation assistant now reads and judges slide animation. The deck view lists each slide's show click by click, naming whole items by their unit ids, and design notes point out too many clicks, an item that comes in piece by piece, a box shown empty or after its text, animated furniture and content that comes in against the reading order. `applyMotion` brings a hand-drawn slide in one idea per click, as its structure reads: each item of repeated items, each card with its text, each other piece, with the header, furniture and joining lines staying on screen. Commands that declare `group`, such as `addShapeAnimation` and `clearShapeAnimations`, accept a unit or item id and act on all its shapes together.

  演示文稿助手开始读懂并评判动画。读稿视图逐页列出按点击排列的出场顺序，整项出场时写成单元 id；设计提示指出点击太多、一项分几次出场、底框先空着出现或晚于文字出现、版式元素被设了动画、出场顺序与阅读顺序相反。`applyMotion` 对手工排版的页按页面结构分块，一个意思一次点击：重复单元的每一项、每张卡片连同文字、其他内容各一块，页头、版式元素和连线留在屏幕上。声明了 `group` 的命令（如 `addShapeAnimation`、`clearShapeAnimations`）可以直接指向单元或单项，整组一起处理。

- The presentation assistant now judges how a slide uses its space. The layout check reports a straight line running through drawn text, such as an axis left under a new heading, and design notes point out a long line that joins nothing, an empty box, a card its content fills only partly, repeated items of different sizes or spacing, and the top or bottom of the body left empty while the content crowds the other end. Edges that almost line up inside one item are no longer noted.

  演示文稿助手开始判断页面空间用得好不好。版面检查会报告穿过文字的直线（例如拆页后压在新标题下的轴线）；设计提示指出不连接任何内容的长线、什么都没装的底框、内容只占一部分的卡片、大小或间距不一的重复单元，以及正文区上方或下方大片空着、内容挤在另一端。同一单元内部的近似对齐不再提示。

- The presentation assistant now reads what each slide shows instead of a flat list of shapes. The deck view lists the header, then the content in reading order: items that repeat one structure, such as a timeline's columns, a row of cards or a numbered list, as one unit with a line per item and the lines that join them; boxes and panels with what they hold; and the furniture repeated on other slides on one line. Straight lines such as axes and arrows now appear in the view, shapes without text are named by their form, and `delete` removes a whole unit with its lines, or one item of it.

  演示文稿助手开始按页面结构读稿，不再只看平铺的形状清单。读稿视图先列页头，再按阅读顺序列内容：结构相同、重复出现的项（时间轴的各列、一排卡片、编号列表）合成一个单元，每项一行，并写出串起它们的轴线或箭头；底框和面板连同里面的内容一起列出；各页重复的版式元素收成一行。轴线、箭头等直线现在出现在视图里，没有文字的形状按绘制形状命名；`delete` 可以删除整个单元（连同连线）或其中一项。

- The presentation assistant now designs from a style library of 16 style cards, each drawn from studying about a thousand real deck covers. Each card states a design idea, its hero visual and how to draw it from shapes or describe it for a generated picture, its choices on each style dimension, the ranges of page tones and primary colour, its element vocabulary, how it draws titles, cards, badges and headers, its page tendencies and what it avoids; none holds a fixed layout. A design language names the card it follows and may blend a second; the deck view says where to read the card and where the design leaves its ranges, offered directions must each follow a different card, and the directions view shows each direction's style. A new style-library skill, generated from the cards, lists them with the candidate cards for each kind of deck.

  演示文稿助手改为从风格库出发做设计。风格库共 16 张风格卡，全部来自对约一千张真实模板封面的研究。每张卡写明设计主张、主视觉及其形状画法或生成图片的风格词、各风格维度上的选择、页面明暗与主色的取值范围、元素词汇、标题组、卡片、徽章和页眉的画法、页面倾向与禁忌，不含任何固定版面。设计语言写明依据哪张卡，可以混合第二张；读稿视图给出读卡位置并指出超出范围之处，提出的设计方向必须各用不同的卡，方向视图会显示每个方向的风格。新增由风格卡生成的“风格库”技能，列出全部卡和每种题材的候选卡。

- The presentation assistant can draw illustrations itself: an `illustration` object holds SVG markup, which is cleaned of scripts and outside references and placed in proportion inside its frame at once. Where pictures cannot be generated it draws characters and scenes this way, so children's and story decks always show their characters. Picture generation also recognises Qwen API keys on `maas.qianwenaiapi.com`, and a picture that fails is tried again twice.

  演示文稿助手可以自己画插画：`illustration` 对象里写 SVG，清理脚本与外部引用后按比例放进框内，立即显示。不能生成图片时，人物和场景都这样画，儿童与故事课件一定画出主角。生图也能识别 `maas.qianwenaiapi.com` 上的千问密钥，生成失败的图片会再试两次。

- Slide editor commands can carry a `label` for people. Review cards name a described command's change with it, followed by the text it writes, instead of the English description the model reads.

  幻灯片编辑器的命令可以带给人看的名称 `label`。审阅卡片用它和写入的文字命名改动，不再显示给模型看的英文说明。

- The presentation assistant designs before it draws: its instructions ask it to settle what a deck is for, give each slide one point stated in its title, choose the composition from the content and avoid stock defaults, and the slides document SDK can serve skills, such as a design method, through `skill_read`.

  演示文稿助手先想清楚再动手：系统说明要求先明确稿件用途，每页一个结论并写进标题，按内容选构图，避开千篇一律的默认做法；幻灯片文档 SDK 可以经 `skill_read` 提供设计方法等技能。

- The slide editing result lists the slides an edit added, so the model can target a new slide in its next call without reading the deck again.

  幻灯片编辑结果会列出这次新建的页，模型下一次调用可以直接指向新页，不必先重新读取整份文稿。

- The presentation assistant now accepts the ways models naturally write deck edits instead of refusing them. Parameters written beside the target are moved into params and a target written inside params is moved out; a single block to delete joins the list; a command that takes one block runs once for each of several; an unknown operation is answered with the closest names first. Text, fill, outline and highlight colours accept the deck's colour roles (primary, accent, text…), resized shapes accept w and h, text anchors accept middle, text boxes accept a font, a design language's fonts accept a family name or family field and page text accepts a hex colour, and drawn slides accept display and small text roles, a pageNumber object, a component title beside the component, an item's number and any positive line width. Replaying 182 refused edits from earlier conversations, 152 now pass. Drawing a slide named by the id it will get adds it after the last slide, and a picture placeholder says on the slide that its picture is being generated, so neither the person nor the assistant takes it for a failed picture.

  演示文稿助手现在接受模型自然写出的编辑方式，不再直接拒绝：写在目标旁边的参数会挪进 params，写进 params 的目标会挪回外层；要删除的单个 block 并入列表；只接受一个 block 的命令收到多个时逐个执行；写错操作名时先给出最接近的名字。文字、填充、描边和高亮颜色可以写稿件的颜色角色（primary、accent、text 等），改位置可以用 w、h，文字垂直位置可以写 middle，文本框可以指定字体；设计语言的字体可以只写字体名或写 family，各页文字色可以写十六进制；绘制幻灯片可以用 display、small 两种文字角色、pageNumber 对象，组件标题可以写在组件外层，条目可以写 number，线宽只要是正数即可。用此前对话里被拒的 182 次编辑重放，现在有 152 次能通过。按新页将得到的编号绘制幻灯片时，会在最后加上这一页；配图占位会在页面上写明“AI 配图生成中…”，用户和助手都不会把它当成生成失败。

- The presentation assistant now edits a large request a slide or two at a time, so changes show as it goes, and keeps an existing deck's look when improving it, changing the style only when asked.

  演示文稿助手处理多页请求时每次改一两页，改动随做随显示；优化已有稿件时沿用原来的样子，只有用户要求时才换风格。

- Slide documents can report layout problems measured on the drawn slide: text running out of its box, text covering other text or content, text leaving the filled box behind it, and text or content leaving the slide. The slide view lists them after each slide's shapes, and the instructions tell the model to fix them. A slide document may provide `settle()` for work a read depends on, such as measuring slides in later tasks; the core waits for it before reads and edit results.

  幻灯片文档可以报告按实际排版测出的版面问题：文字超出文本框、文字压住其他文字或内容、文字越出所在的填充框，以及文字或内容超出页面。幻灯片视图在每页形状之后列出这些问题，系统说明要求模型修正。幻灯片文档可以提供 `settle()`，用于读取所依赖、在后续任务中完成的工作（如分页测量），核心在读取和返回编辑结果前等待它完成。

- In one deck edit, operations can now draw on slides an earlier operation of the same call adds: those slides take the next free ids in the order they are added (s6, s7… after s5), so an operation naming s6 right after adding a slide works instead of failing with "slide s6 does not exist". The whole call stays one undo step.

  一次稿件编辑里，后面的操作现在可以直接画在前面操作刚加的页上：新加的页按添加顺序取下一个编号（已有 s5 时依次为 s6、s7…），所以加页后紧接着引用 s6 的操作能成功，不再报“slide s6 does not exist”。整次调用仍是一步撤销。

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

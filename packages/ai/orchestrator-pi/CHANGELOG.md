# @quirekit/ai-orchestrator-pi

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Whiteboard note recognition now checks the complete request size, splits large pages, and links each line to its strokes. Retry a failed region without resending completed work. The editor keeps the source in view during review. Hosts can run the same recognition session without a window.

  白板整理手稿时会检查完整请求大小，按版面分区识别大页，并保留每行与原笔迹的关联。某一区识别失败后可单独重试。校对时原稿会避开笔记面板。宿主也能在无窗口环境中使用同一套识别流程。

## 0.5.0

### Patch Changes

- Long conversations are compacted at a usable context of 400,000 tokens by default instead of the model's full window, or at a model's lower price tier when it has one. The limit can be chosen per model. Besides the summary, a compaction keeps earlier requests in the person's own words and the plan of an unfinished task. Compactions report their progress and sizes, and one started by the person can be stopped while the next request waits in the queue.

  长对话默认在可用上下文达到 400K tokens 时压缩，不再等到接近模型上限；按长度分档计价的模型以低价档为准，也可以按模型调整。压缩除摘要外，还会保留较早的用户原话和未完成任务的计划。压缩过程会报告进度和前后大小，手动压缩可以停止，期间可以排队下一条请求。

- Reviews of assistant edits list a section it inserted, together with the empty paragraph that comes with it; before, such a section could be missing from the card. A compaction marker opens to your own words and the plan first, then a summary in your language without internal paragraph ids. Starting a compaction scrolls to its progress. While the assistant waits for your answer it says so, step titles are no longer cut short by a long status, and links to edited places always have a readable label.

  审阅 AI 的修改时，会列出它新增的一节，随节带来的空段落并入同一处；此前这一节可能不出现在卡片里。展开压缩标记，先看到你的原话和计划，再看到用你的语言写的摘要，不再出现内部段落编号。开始压缩时会滚到进度处。AI 等你回答时会明说，步骤标题不再被较长的状态挤短，修改位置的链接都有可读的名称。

- The assistant now knows what became of its edits: accepted, rejected, decided one by one, undone or redone. The next request tells it what changed, and compaction summaries state the final result instead of calling settled edits pending. Review cards follow undo and redo. The assistant can also look at pages that were never scrolled into view, with either render backend.

  AI 现在知道自己的修改最后怎么样了：接受、拒绝、逐条处理、撤销还是重做。下一次请求会告诉它有哪些变化，压缩摘要也按最终结果写，不再把处理过的修改说成待审阅。审阅卡会随撤销和重做更新。没有滚动到的页面，AI 也能直接查看，两种渲染方式都支持。

## 0.4.0

### Patch Changes

- Document assistants now skip redundant summaries, reuse matching request prefixes when possible and refresh document context when a tool sequence continues after compaction. Use `/compact` with an optional focus to preserve important decisions. The chat panel shows estimated context use after compaction and separates automatic summary costs in task usage.

  文档助手会跳过重复摘要，在条件合适时复用请求前缀，并在压缩后继续调用工具时刷新文档上下文。可用 `/compact` 指定需要保留的重点。聊天面板会显示压缩后的上下文估算值，并在本次用量中单列自动摘要开销。

- Document assistants can pause for answers, show plan and helper progress, and read selected sections of locally extracted reference files. Users can preview and reuse files and recover them with queued or failed prompts. Supported editors offer page-level reads and optional visual checks, including PowerPoint click states. Opening conversation history respects saved approval settings.

  文档助手可通过问题卡收集答案并继续原任务，展示计划和子任务进度，按需读取本地提取的参考资料。用户可预览、再次引用文件，取回排队或失败的请求时也能恢复附件。支持的编辑器可按页读取和按需查看页面图像，演示文稿可检查指定点击后的画面。打开历史会话时会保留已保存的授权选择。

- Expand Task usage below an assistant reply to see request times, input and output tokens, cache hits, reasoning, tools and retries. The presentation assistant groups independent reads when possible and shortens repeated parameter descriptions. Direct DeepSeek Flash and Pro connections respect explicit off and maximum thinking settings.

  展开助手回复下的“本次用量”，可查看每次请求的耗时、输入输出、缓存命中、思考用量、工具调用和重试。演示文稿助手会尽量在同一轮读取互不依赖的资料，合并重复的参数说明。直连 DeepSeek Flash 和 Pro 时，关闭思考和最高思考档位按所选设置发送。

- Document assistants now open the latest streaming reasoning block and collapse it when reasoning ends. You can scroll back or collapse the block while it streams and reopen it later. Narrower default sidebars leave more room for the document, and the presentation editor remembers manual resizing separately for each layout.

  文档助手会自动展开最新一段思考，思考结束后收起。生成时可向上回看或手动收起，结束后仍可重新展开。默认侧栏更窄，为文档留出更多空间，演示编辑器会按布局分别保留手动调整的宽度。

- Follow up on previously attached documents in the same conversation, search for passages, read selected sections together and calculate numeric summaries locally. Vision models can inspect requested reference pages in supported editors. Hosts can configure file limits, model-specific image handling, parsers, OCR and search ranking.

  同一对话可以继续引用已添加的文档，检索片段、批量读取指定部分，并在本地汇总表格数值。支持看图的模型可在相应编辑器中按需查看附件页面。宿主可配置文件限制、不同模型的图片处理方式、解析器、文字识别和检索排序。

- Resume interrupted document tasks from a reviewable draft, adjust live plans, stop individual helpers and inspect file reads and model usage. Conversation files can be reused or reparsed, with opt-in retention of originals and local preferences. The editor integrations offer native delivery actions, guarded history for Classic and presentations, and direct insertion of original pictures into slides.

  中断后可先核对续做草稿，执行中可调整计划、停止单个子任务，并查看附件读取范围和模型用量。会话资料可复用、重新解析，原件和偏好可按需保存在本机。各编辑器按自身能力提供保存或下载操作，Classic 与演示文稿支持核对版本后回退连续修改，演示文稿还可直接插入聊天原图。

- The presentation assistant can read slide text for summaries, compare four slides per image and zoom in on selected pages of the open deck or an attached PPTX. It reuses unchanged pictures and keeps animation checks separate. Models without image input can still read extracted text. Reattach a reference after reloading to inspect its layout again.

  演示文稿助手可按需读取文字做摘要，将当前稿或附件 PPTX 每四页合成一张总览图，再单看指定页。未变化的画面可复用，动画帧单独检查。纯文字模型仍可读取提取出的文字。重新加载对话后，如需再看参考稿的版式，请重新添加原文件。

## 0.3.3

### Patch Changes

- Expose whether a Host profile accepts an explicit request to disable reasoning and export the matching request header name. Preserve layout line breaks, numbers and explicitly marked spelling examples when verifying proofreading suggestions.

  公布 Host 模型是否支持按请求关闭思考，并导出对应的请求头名称。核对校对建议时保留版面换行、数值和明确标出的错词示例。

- Show each verified PDF summary section and its page citations in the shared AI panel as it becomes available. Keep those sections usable when generation stops or the model request fails, and display the same provider failure categories as other AI requests.

  PDF 摘要的每一段通过核验后，即可在通用 AI 面板阅读并定位原页。停止生成或模型请求失败时，已核验的内容和出处仍可使用。模型失败原因沿用通用 AI 的分类。

## 0.3.2

## 0.3.1

### Patch Changes

- Keep conversations with Qwen models on Alibaba Cloud cached from one request to the next, which lowers input costs, and turn their thinking off when the thinking level is off. An overdue provider account is now reported as a quota problem instead of a connection failure, and tool arguments that a model writes as JSON text are accepted.

  阿里云上的通义模型在多轮请求之间稳定命中缓存，降低输入费用；思考档位设为关闭时真正关闭思考。服务商账号欠费时提示额度问题，不再提示检查连接；模型把工具参数写成 JSON 文本时也能正常执行。

## 0.3.0

### Patch Changes

- Recognize selected PNG or JPEG files with a configured vision model. Review the source and editable results, match existing headings or create a worksheet, and apply the import as one reversible workbook edit.

  使用已配置的视觉模型识别所选 PNG 或 JPEG。对照原图校对结果，可匹配现有表头或新建工作表，整批写入可一次撤销。

- Let the workbook assistant read A1 ranges directly on the captured worksheet or an explicitly identified worksheet. Provide reusable workbook targets and concise model tool definitions while validating the full native schemas. Allow the assistant to correct invalid command parameters before staged edits are submitted for review.

  工作簿助手可在发问时捕获的工作表或明确指定的工作表上直接读取 A1 区域。返回可用于后续编辑的目标，模型工具按需获取完整参数，执行时校验原生参数。助手可在暂存编辑送审前修正错误的命令参数。

- Stage and recalculate successive edits in a local workbook assistant request. Read proposed results during the turn, then review, apply, and undo the combined edit as a single transaction.

  本地工作簿助手可在一轮任务中连续暂存修改并重算。助手能读取候选结果后继续操作，整批改动一次审阅、提交和撤销。

## 0.2.1

## 0.2.0

### Patch Changes

- Model answers stream in a Worker, so long edits no longer freeze the page. Browser-direct and Host runtimes take an optional `streamWorker`; with one, every provider request (Agent turns, compaction and document transforms) runs in the Worker, which parses streamed tool arguments there and sends events back in batches about every 40 ms. The new `@quirekit/ai-orchestrator-pi/worker-client` entry starts the Worker, and `resolveQuireAiModelConnection` starts one on the first model call by default; pass `streamWorker: false` to stream on the page. Without Worker support, with a custom `fetch`, or when the Worker fails to load, requests run on the page as before. Tools, instructions and views the model sees are unchanged.

  模型回答改在 Worker 中流式处理，大段编辑不再让页面卡住。浏览器直连与 Host 运行时新增可选的 `streamWorker`；提供后，所有 provider 请求（智能体每轮、对话压缩、文档变换）都在 Worker 中进行，流式工具参数在那里解析，事件约每 40 毫秒合并一批发回主线程。新入口 `@quirekit/ai-orchestrator-pi/worker-client` 负责启动 Worker，`resolveQuireAiModelConnection` 默认在第一次调用模型时启动一个；传 `streamWorker: false` 则仍在页面中流式处理。不支持 Worker、配置了自定义 `fetch` 或 Worker 加载失败时，请求照旧在页面中进行。模型看到的工具、说明与视图不变。

- Hosts can let the document assistant hand independent parts of a large job to helpers that work on the document at the same time, with `maxHelpers` from 2 to 4; each helper is its own conversation with the same model and document request, and the chat shows the call as working on parts in parallel. The presentation assistant keeps them off for now, because the model service it was measured with serves one request of an account at a time. Slides added after the same slide in one edit now keep the order they were written in.

  宿主可以用 `maxHelpers`（2–4）让文档助手把大任务里彼此独立的部分交给几位助手同时完成；每位助手是一条独立对话，使用同一个模型和同一个文档请求，聊天面板显示为“分组同时处理”。演示文稿助手暂不开启，因为实测所用的模型服务对同一账号一次只处理一个请求。同一次编辑里在同一页后连续加页，现在按书写顺序排列。

- The AI workspace can be shown wide, with the conversation list beside the transcript, or as a full page with the document previewed beside it; hosts declare the layouts they arrange through `layouts` and `onLayoutChange`. The composer takes images and text files by picking, pasting or dropping: text files are read into the request, images go to models that read them, and a model that cannot gets a clear notice instead. An empty conversation opens a start page with the product's tasks and a template library, configured through `startPage`.

  AI 工作区新增宽屏（对话列表常驻在旁）与整页（文档在旁预览）两种布局，宿主经 `layouts` 与 `onLayoutChange` 声明自己能排的布局。输入框可选择、粘贴或拖入图片与文本文件：文本文件读进请求，图片交给能看图的模型，不能看图时给出明确提示。空白对话显示入口页，按产品给出常用任务与模板库，经 `startPage` 配置。

- Let people steer a running AI request, branch a conversation from an answer, compact a long conversation and pick skills with `/`. A message sent while the assistant is working is read by the model before its next step; a branched conversation keeps the model's memory up to that answer; failures name rate limits and an exceeded context and offer another model or compacting.

  AI 对话支持插话、从回答分出新对话、压缩对话记录，以及输入 `/` 选用技能。生成中发出的话，模型在下一步前会读到；分支出的对话保留到该回答为止的模型记忆；请求失败时区分限流与上下文超长，并提供换模型或压缩。

- Keep the AI conversations of each document. A new conversation no longer discards the previous one: the panel title switches between the document's conversations, which can be searched, renamed, pinned and deleted, and each conversation continues its own model memory after a reload. A status line shows the thinking level and how much of the model's context the conversation uses. Markdown and slide editors mount the assistant through one shared `mountQuireAiDocumentPanel()`; MD Editor keeps conversations when the host passes `documentKey`.

  AI 对话按文档保存。新建对话不再丢弃之前的对话：面板标题可切换本文档的对话，并支持搜索、改名、置顶和删除；刷新后每个对话都接着自己的模型记忆继续。状态栏显示思考强度和对话占用的上下文比例。Markdown 与演示文稿编辑器改用同一个 `mountQuireAiDocumentPanel()` 装配助手；MD Editor 在宿主传入 `documentKey` 时保存对话。

- The presentation assistant can look at slides. A model that takes image input gets the new `slide_look` tool, which shows up to four slides as the show draws them with what to judge (where the eye goes first, overlaps, balance of space, alignment, consistency with the deck), and is asked to look at the slides it changed before finishing. Document tools can now answer with pictures and declare it, so Agent adapters offer them only to models that see images. qwen3.7-plus is recognised as reading images.

  演示文稿助手可以看幻灯片了。能接收图片的模型会拿到新工具 `slide_look`：一次最多看 4 页，按放映效果画成图片，并附上评审要点（视线先落在哪里、有没有重叠、留白是否均衡、是否对齐、与整套是否一致）；系统说明要求结束前看一遍改过的页。文档工具的结果可以带图片并在描述里声明，编排层只把这类工具交给能看图的模型。qwen3.7-plus 被识别为能看图的模型。

## 0.1.0

## 0.0.3

## 0.0.2

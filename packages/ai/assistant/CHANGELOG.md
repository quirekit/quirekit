# @quirekit/ai-assistant

## 0.5.4

### Patch Changes

- `createQuireAiPageProviders` connects an application's own models to the PDF editor: the assistant, proofreading, translation, the outline and diagrams. It returns callbacks named like the properties of `PdfEditor`.

  `createQuireAiPageProviders` 把应用自己管理的模型接到 PDF 编辑器，包括助手、校对、翻译、生成目录和图示。返回值与 `PdfEditor` 的属性同名，可以直接传入。

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Long conversations are compacted at a usable context of 400,000 tokens by default instead of the model's full window, or at a model's lower price tier when it has one. The limit can be chosen per model. Besides the summary, a compaction keeps earlier requests in the person's own words and the plan of an unfinished task. Compactions report their progress and sizes, and one started by the person can be stopped while the next request waits in the queue.

  长对话默认在可用上下文达到 400K tokens 时压缩，不再等到接近模型上限；按长度分档计价的模型以低价档为准，也可以按模型调整。压缩除摘要外，还会保留较早的用户原话和未完成任务的计划。压缩过程会报告进度和前后大小，手动压缩可以停止，期间可以排队下一条请求。

- The assistant now knows what became of its edits: accepted, rejected, decided one by one, undone or redone. The next request tells it what changed, and compaction summaries state the final result instead of calling settled edits pending. Review cards follow undo and redo. The assistant can also look at pages that were never scrolled into view, with either render backend.

  AI 现在知道自己的修改最后怎么样了：接受、拒绝、逐条处理、撤销还是重做。下一次请求会告诉它有哪些变化，压缩摘要也按最终结果写，不再把处理过的修改说成待审阅。审阅卡会随撤销和重做更新。没有滚动到的页面，AI 也能直接查看，两种渲染方式都支持。

- Document actions submitted while local history is opening now wait for the conversation to become ready. The first request can start immediately after restoration without losing a draft or silently failing to queue.

  文档助手在恢复本地历史时会等待会话就绪再发送首条操作，避免覆盖草稿或漏掉首次点击的摘要和润色请求。

- PDF and OFD hosts can use the same cancellable choice between local recognition and a configured vision model in Vue and React. Switching documents also closes a pending choice.

  PDF 和 OFD 可以在 Vue 与 React 中共用识别方式选择，支持选择本机识别或已配置的视觉模型。切换文档会关闭尚未确认的选择。

- Use the same shape previews, color menu focus behavior and model settings in both editors. React Classic now supports reopening, editing and removing phonetic guides and East Asian text layouts, plus table styles, border settings and AutoFit. Markdown version dialogs report busy state consistently.

  两端共用形状预览、颜色菜单焦点处理和模型设置。React Classic 支持回填、编辑及移除拼音指南与中文排版，补齐表格样式、边框设置和自动调整。Markdown 版本对话框同步显示忙碌状态。

- Connect to Open WebUI with an HTTPS API key or pair a signed-in browser tab through QuireKit Connect without entering your enterprise password in the editor.

  可通过 HTTPS API 密钥连接 Open WebUI，或使用 QuireKit Connect 扩展配对已登录的标签页，无需在编辑器内输入企业密码。

- Open WebUI setup now starts with browser pairing, shows HTTP transmission warnings and separates API key setup from paired model selection.

  Open WebUI 默认引导用户配对浏览器标签页，使用 HTTP 时提示明文传输风险，并将 API 密钥设置与扩展选模流程分开。

- PDF workspaces can use the same providers for proofreading, corrections, comments, page translation and translated PDF copies. Compact review tools prioritize proofreading and translation. Hosts can opt into low overhead for page batches without changing chat preferences.

  PDF 工作区共用校对、原文修正、评论、逐页翻译和译文副本服务。窄屏审阅工具优先显示校对与翻译，宿主可为批量页面任务降低推理开销，保留原有对话设置。

- React editors can connect a document to the assistant with the same model settings, permissions, attachments and conversation lifecycle as Vue. Choosing a suggested task now keeps text and references already in the draft, including tasks that select a skill.

  React 编辑器可以把当前文档接入助手，和 Vue 共用模型设置、权限、附件及会话管理。选择常用任务会保留草稿中的文字和引用，带技能的任务也一样。

- Allow hosts to offer a choice of vision and local recognition for explicit PDF and OFD OCR actions. The demos prefer a compatible vision model, require confirmation before sending page images, and keep local OCR available.

  PDF 和 OFD 的主动文字识别支持选择视觉模型或本地引擎。演示应用优先提供可用视觉模型，发送页面图像前需用户确认，也可使用本地识别。

- The whiteboard assistant retries interrupted downloads without reloading the board. It now distinguishes a blocked browser storage permission from a network failure.

  白板助手下载中断后可原位重试，保留当前画布。浏览器拒绝访问本机存储时，助手会单独提示如何恢复。

- Mark rectangles or frames as export regions to download one ZIP with a full-page PNG and a separate PNG for each region. Pages without regions still export as a single PNG. Whiteboard controls now follow the selection, text stays in place when editing starts, and asset creation and removal show a preview. AI drafts stay in the conversation for review, with page images matched to the draft and fewer duplicate error messages.

  将矩形或分区框设为导出分区，即可一次下载包含整页总览和各分区独立 PNG 的 ZIP。未设置分区的页面仍导出一张 PNG。白板工具栏跟随选区，双击编辑时文字保持原位，创建和删除素材时可核对缩略图。AI 草稿在对应回复中审阅，查看画面时匹配草稿页面，并减少重复的错误提示。

- Whiteboard extensions can run cancellable tasks on the current page or selection and link results back to unchanged source objects. The AI runtime can organize an isolated snapshot into paragraphs and tasks using the configured vision model.

  白板扩展可针对当前页或选区执行可取消的任务，并从结果定位到尚未变动的原稿对象。AI 运行时可通过已配置的视觉模型，将独立快照整理为段落和待办。

## 0.4.0

### Patch Changes

- Document assistants now skip redundant summaries, reuse matching request prefixes when possible and refresh document context when a tool sequence continues after compaction. Use `/compact` with an optional focus to preserve important decisions. The chat panel shows estimated context use after compaction and separates automatic summary costs in task usage.

  文档助手会跳过重复摘要，在条件合适时复用请求前缀，并在压缩后继续调用工具时刷新文档上下文。可用 `/compact` 指定需要保留的重点。聊天面板会显示压缩后的上下文估算值，并在本次用量中单列自动摘要开销。

- Document assistants can pause for answers, show plan and helper progress, and read selected sections of locally extracted reference files. Users can preview and reuse files and recover them with queued or failed prompts. Supported editors offer page-level reads and optional visual checks, including PowerPoint click states. Opening conversation history respects saved approval settings.

  文档助手可通过问题卡收集答案并继续原任务，展示计划和子任务进度，按需读取本地提取的参考资料。用户可预览、再次引用文件，取回排队或失败的请求时也能恢复附件。支持的编辑器可按页读取和按需查看页面图像，演示文稿可检查指定点击后的画面。打开历史会话时会保留已保存的授权选择。

- Hosts that keep AI model settings can supply their own description of where the models work and how keys are stored.

  由宿主保存 AI 模型配置时，可自行提供说明文字，写明模型在哪里可用、密钥如何保存。

- Use @ in the assistant to pick and revisit a page, paragraph, slide object or worksheet range. In presentations, compare slide changes, choose from rendered design samples and download a copy. In Classic, inspect a text excerpt around a direct edit. The latest eligible Classic or presentation edit can be restored while its document is unchanged. In a saved conversation with branching support you can also resume from before that edit and keep the original conversation.

  在助手中输入 @ 可选择并跳转到页面、段落、幻灯片对象或工作表区域。演示文稿支持对比页面修改、选择设计样张和下载副本，Classic 支持查看直接编辑前后的文字节选。文档未被继续编辑时，可恢复最近一次符合条件的 Classic 或演示文稿修改。已保存且支持分支的对话还可从修改前继续，原对话会保留。

- Document assistants now open the latest streaming reasoning block and collapse it when reasoning ends. You can scroll back or collapse the block while it streams and reopen it later. Narrower default sidebars leave more room for the document, and the presentation editor remembers manual resizing separately for each layout.

  文档助手会自动展开最新一段思考，思考结束后收起。生成时可向上回看或手动收起，结束后仍可重新展开。默认侧栏更窄，为文档留出更多空间，演示编辑器会按布局分别保留手动调整的宽度。

- Follow up on previously attached documents in the same conversation, search for passages, read selected sections together and calculate numeric summaries locally. Vision models can inspect requested reference pages in supported editors. Hosts can configure file limits, model-specific image handling, parsers, OCR and search ranking.

  同一对话可以继续引用已添加的文档，检索片段、批量读取指定部分，并在本地汇总表格数值。支持看图的模型可在相应编辑器中按需查看附件页面。宿主可配置文件限制、不同模型的图片处理方式、解析器、文字识别和检索排序。

- Resume interrupted document tasks from a reviewable draft, adjust live plans, stop individual helpers and inspect file reads and model usage. Conversation files can be reused or reparsed, with opt-in retention of originals and local preferences. The editor integrations offer native delivery actions, guarded history for Classic and presentations, and direct insertion of original pictures into slides.

  中断后可先核对续做草稿，执行中可调整计划、停止单个子任务，并查看附件读取范围和模型用量。会话资料可复用、重新解析，原件和偏好可按需保存在本机。各编辑器按自身能力提供保存或下载操作，Classic 与演示文稿支持核对版本后回退连续修改，演示文稿还可直接插入聊天原图。

- Vue and React form controls now use a thin outline on the page surface. Placeholders are easier to distinguish from disabled text. AI provider settings keep the default segmented control on a plain background, show the selected model beside the advanced settings title and stack fields when space is limited.

  Vue 和 React 的表单控件采用页面底色和细边框，占位提示与禁用文字更容易区分。AI 服务商设置去掉了多余的灰底，保留分段控件的默认外观。已选模型名与“自定义设置”同排显示，窄屏下高级字段自动换行。

- Model settings now open in the editor’s current theme and language. The dialog fits its contents, and long Host addresses wrap below the provider name and actions on narrow screens.

  模型设置跟随编辑器当前的主题和语言，弹窗高度随内容调整。窄屏下 Host 地址在服务名称和操作按钮下方换行，编辑与删除按钮始终可见。

- Editor panels now share bookmark lists, link actions, expandable sections and form controls. Spreadsheet formatting uses the common color picker, and OFD measurements support decimal entry. Vue and React tree items expose a single accessible name for each node.

  编辑器面板统一复用书签列表、链接操作、折叠区和表单控件。表格条件格式使用通用取色器，OFD 尺寸字段支持小数输入。Vue 和 React 的树节点都只向读屏软件提供一次节点名称。

- The presentation assistant can read slide text for summaries, compare four slides per image and zoom in on selected pages of the open deck or an attached PPTX. It reuses unchanged pictures and keeps animation checks separate. Models without image input can still read extracted text. Reattach a reference after reloading to inspect its layout again.

  演示文稿助手可按需读取文字做摘要，将当前稿或附件 PPTX 每四页合成一张总览图，再单看指定页。未变化的画面可复用，动画帧单独检查。纯文字模型仍可读取提取出的文字。重新加载对话后，如需再看参考稿的版式，请重新添加原文件。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

### Patch Changes

- The model settings show whether the AI Host answers, and saving a provider with an API key switches from the Host to that provider, so its models appear right away.

  模型设置会显示 AI Host 能否连接；为服务商填好 API 密钥并保存后，会从 Host 切换到该服务商直连，模型立即可用。

- Switch the workbook assistant to the saved model connection in place, keeping the open workbook and the conversation draft.

  保存模型连接后，表格助手原地切换，保留当前工作簿和对话草稿。

- Recognize selected PNG or JPEG files with a configured vision model. Review the source and editable results, match existing headings or create a worksheet, and apply the import as one reversible workbook edit.

  使用已配置的视觉模型识别所选 PNG 或 JPEG。对照原图校对结果，可匹配现有表头或新建工作表，整批写入可一次撤销。

- Create and refresh AI worksheet formulas using a configured model. Review each formula and text result before applying a batch that supports undo, collaboration, and XLSX round trips.

  使用已配置的模型创建或刷新工作簿 AI 函数。确认公式与结果后批量写入，支持撤销、协作和 XLSX 往返。

## 0.2.1

## 0.2.0

### Patch Changes

- Picture requests accept an `AbortSignal`, so a host can stop the Qwen-Image generation and download it started. The presentation assistant generates each picture placeholder once even when another request ends meanwhile, and stops when the editor closes. Its SVG illustrations are stored the way Office stores SVG pictures, with a bitmap the editor draws after the request, so readers without SVG show them too.

  生图请求可以传入 `AbortSignal`，宿主能停止已发出的千问生图与下载。演示文稿助手在其他请求中途结束时不会重复生成同一张配图，编辑器关闭时停止生成。助手画的 SVG 插画按 Office 存储 SVG 图片的方式保存，请求结束后由编辑器补画位图，不支持 SVG 的软件也能显示。

- Rework the model menu. Models are grouped by provider and show their context length and whether they reason; favorites stay on top and Cmd/Ctrl + / switches between them. The thinking level of a reasoning model is chosen in the menu and remembered for that model, and each stored conversation comes back with the model it used.

  模型菜单重做：按服务商分组，标出上下文长度与是否推理；常用模型放在最上面，Cmd/Ctrl + / 在常用模型之间切换。推理模型的思考强度在菜单里选，并按模型记住；保存的对话打开时恢复它用过的模型。

- Model answers stream in a Worker, so long edits no longer freeze the page. Browser-direct and Host runtimes take an optional `streamWorker`; with one, every provider request (Agent turns, compaction and document transforms) runs in the Worker, which parses streamed tool arguments there and sends events back in batches about every 40 ms. The new `@quirekit/ai-orchestrator-pi/worker-client` entry starts the Worker, and `resolveQuireAiModelConnection` starts one on the first model call by default; pass `streamWorker: false` to stream on the page. Without Worker support, with a custom `fetch`, or when the Worker fails to load, requests run on the page as before. Tools, instructions and views the model sees are unchanged.

  模型回答改在 Worker 中流式处理，大段编辑不再让页面卡住。浏览器直连与 Host 运行时新增可选的 `streamWorker`；提供后，所有 provider 请求（智能体每轮、对话压缩、文档变换）都在 Worker 中进行，流式工具参数在那里解析，事件约每 40 毫秒合并一批发回主线程。新入口 `@quirekit/ai-orchestrator-pi/worker-client` 负责启动 Worker，`resolveQuireAiModelConnection` 默认在第一次调用模型时启动一个；传 `streamWorker: false` 则仍在页面中流式处理。不支持 Worker、配置了自定义 `fetch` 或 Worker 加载失败时，请求照旧在页面中进行。模型看到的工具、说明与视图不变。

- Hosts can let the document assistant hand independent parts of a large job to helpers that work on the document at the same time, with `maxHelpers` from 2 to 4; each helper is its own conversation with the same model and document request, and the chat shows the call as working on parts in parallel. The presentation assistant keeps them off for now, because the model service it was measured with serves one request of an account at a time. Slides added after the same slide in one edit now keep the order they were written in.

  宿主可以用 `maxHelpers`（2–4）让文档助手把大任务里彼此独立的部分交给几位助手同时完成；每位助手是一条独立对话，使用同一个模型和同一个文档请求，聊天面板显示为“分组同时处理”。演示文稿助手暂不开启，因为实测所用的模型服务对同一账号一次只处理一个请求。同一次编辑里在同一页后连续加页，现在按书写顺序排列。

- Show provider cards in the AI model settings. Models that share a connection are grouped under one provider with its status; "Test connection" reads the provider's model list, and offered models can be added or removed by ticking them.

  AI 模型设置改为服务商卡片：连接相同的模型归在一个服务商下并显示状态；“测试连接”读取服务商的模型列表，勾选即可添加或移除模型。

- Offer model providers as plugins in the AI settings. The built-in plugins add Kimi, Zhipu GLM, SiliconFlow and Volcano Ark (Doubao) beside DeepSeek, Qwen, MiMo, OpenAI and Anthropic, each with a link to the page where people create a key; a provider added without a model takes the first model ticked from its list. `quireAiOpenRouterProvider()` adds OpenRouter with account sign-in, and hosts pass the plugins they want through `providers`.

  AI 设置里的模型服务商改为插件：内置插件在 DeepSeek、通义千问、MiMo、OpenAI、Anthropic 之外新增 Kimi、智谱 GLM、硅基流动、火山方舟（豆包），每家都带创建 API Key 的页面链接；没有填模型的服务商，用模型列表里第一个勾选的模型。`quireAiOpenRouterProvider()` 提供带账号登录的 OpenRouter，宿主通过 `providers` 选择要启用的插件。

- Saving model settings no longer reloads the page. The settings handle holds the newly saved connection, and the Classic, MD Editor and presentation assistants switch their open conversations to the new models in place, keeping what each conversation shows; a request that is running finishes first. Hosts that pass their own `reconnect` keep it.

  保存模型设置不再刷新页面。设置句柄保存后即持有新的连接，Classic、MD Editor 与演示文稿助手打开的对话就地换上新模型，保留当前对话内容；正在运行的请求结束后再切换。传入自己 `reconnect` 的宿主保持原有行为。

- AI settings are rebuilt around providers. A settings dialog lists each provider on one line with its mark and status; a provider is added by picking it from a list with logos, signing in where the provider allows it or pasting a key, and its address, protocol and models sit under collapsed custom settings. A QuireKit AI Host is added the same way. Each provider saves on its own and the application reconnects once when the dialog closes. Provider plugins can carry a `logo`, and `QuireSelect` gains a `leading` slot for an icon before the value. The model menu becomes two levels: it shows the model and thinking level, and opens a searchable model list or the levels in place.

  AI 设置改为按服务商组织：设置弹窗里每个服务商一行，显示标志和状态；添加时从带标志的列表选择服务商，可登录的直接登录，否则填写密钥，接口地址、类型和模型收在“自定义设置”里；QuireKit AI Host 也用同样方式添加。每个服务商单独保存，关闭弹窗时才重新连接一次。服务商插件可以带 `logo`，`QuireSelect` 新增 `leading` 插槽，用来在值前显示图标。模型菜单改为两级：第一级显示模型和思考强度，点开后在原位置显示可搜索的模型列表或思考档位。

- The AI workspace can be shown wide, with the conversation list beside the transcript, or as a full page with the document previewed beside it; hosts declare the layouts they arrange through `layouts` and `onLayoutChange`. The composer takes images and text files by picking, pasting or dropping: text files are read into the request, images go to models that read them, and a model that cannot gets a clear notice instead. An empty conversation opens a start page with the product's tasks and a template library, configured through `startPage`.

  AI 工作区新增宽屏（对话列表常驻在旁）与整页（文档在旁预览）两种布局，宿主经 `layouts` 与 `onLayoutChange` 声明自己能排的布局。输入框可选择、粘贴或拖入图片与文本文件：文本文件读进请求，图片交给能看图的模型，不能看图时给出明确提示。空白对话显示入口页，按产品给出常用任务与模板库，经 `startPage` 配置。

- Let people steer a running AI request, branch a conversation from an answer, compact a long conversation and pick skills with `/`. A message sent while the assistant is working is read by the model before its next step; a branched conversation keeps the model's memory up to that answer; failures name rate limits and an exceeded context and offer another model or compacting.

  AI 对话支持插话、从回答分出新对话、压缩对话记录，以及输入 `/` 选用技能。生成中发出的话，模型在下一步前会读到；分支出的对话保留到该回答为止的模型记忆；请求失败时区分限流与上下文超长，并提供换模型或压缩。

- Keep the AI conversations of each document. A new conversation no longer discards the previous one: the panel title switches between the document's conversations, which can be searched, renamed, pinned and deleted, and each conversation continues its own model memory after a reload. A status line shows the thinking level and how much of the model's context the conversation uses. Markdown and slide editors mount the assistant through one shared `mountQuireAiDocumentPanel()`; MD Editor keeps conversations when the host passes `documentKey`.

  AI 对话按文档保存。新建对话不再丢弃之前的对话：面板标题可切换本文档的对话，并支持搜索、改名、置顶和删除；刷新后每个对话都接着自己的模型记忆继续。状态栏显示思考强度和对话占用的上下文比例。Markdown 与演示文稿编辑器改用同一个 `mountQuireAiDocumentPanel()` 装配助手；MD Editor 在宿主传入 `documentKey` 时保存对话。

- Creating a presentation with the assistant now runs in stages without review cards. A request on an empty deck, or one sent to build a confirmed storyline, applies its edits at once, and the deck from before the build can be restored from the storyline view. Editing a built storyline and building again asks only for the changed, added or removed slides. When the look is still open, the assistant offers two or three design directions with sample slides drawn from the deck's own content in a new directions view, where the person picks one or describes the feeling they want; picking one later redraws the whole deck in it. Slides and selected objects gain "ask AI" entries in their menus and an "AI" button on the selection toolbar that opens an in-place request box, and a slide can be redrawn in another layout from its menu. The document panel reports when a request starts and ends.

  用助手新建演示文稿改为分阶段进行，不再出审批卡片。空白稿件上的请求、以及确认故事线后发出的生成请求，修改会直接写入；故事线视图可以退回到生成前的稿件。成稿后改故事线再生成，只重做改动、新增或删除的页。样子还没定时，助手会先在新的“设计方向”视图里给出两三个方向，每个方向都用稿件自己的内容画了样张，用户可以选一个，或者描述想要的感觉；成稿后再选方向会按它整套重画。幻灯片和选中对象的右键菜单新增让 AI 修改的入口，选区工具条上有“AI”按钮，可在原地输入要求；也可以从右键菜单让 AI 重做某一页的版式。文档面板会通知请求的开始和结束。

- A new presentation now starts from a storyline. Given only a topic, the presentation assistant writes a draft storyline into the file and asks at most three questions; the storyline view opens on its own, where each slide's point and proof can be edited, reordered, added or removed, and confirming it has the assistant build the slides in that order, with missing facts left as marked placeholders. Composed slides number themselves with a slide number field, the takeaway bar is used only where the title does not already say the point, and style covers no longer carry fixed pictures such as a moon or a plant.

  新建演示文稿改为从故事线开始。只给主题时，演示文稿助手先把草稿故事线写进文件并最多问三个问题；故事线视图会自动打开，可以修改每页的结论与证明方式、调整顺序、增删页，确认后助手按故事线顺序成稿，缺少的事实留作标明的占位。排版生成的页面用页码域编号，结论条只用在标题没有说出结论的页上，风格封面不再带月亮、植物这类写死的图形。

- The presentation assistant now generates pictures by default whenever the page is connected to Alibaba Cloud Model Studio (Qwen): the same key reaches the Qwen-Image picture model, called straight from the page, and each picture is downloaded as soon as it is made. Hosts can still pass their own picture source, or `false` to turn pictures off. Without a picture model, the deck view tells the assistant so, and it tells the user before building a deck that needs characters or scenes. Decks for young children and story lessons now use bright illustration styles with the story's characters drawn on the cover and on every story page, and the chalkboard style is no longer offered for them.

  演示文稿助手现在只要连接了阿里云百炼（通义千问），就默认生成图片：用同一个密钥在页面里直接调用通义的 Qwen-Image 生图模型，图片生成后立即下载。宿主仍可传入自己的生图来源，或传 `false` 关闭生图。没有生图模型时，读稿视图会告诉助手，助手在做需要角色或场景的稿件前先提醒用户。给低龄儿童的课件和讲故事的课件改用明亮的插画风格，封面和每个情节页都画出故事主角，不再为它们推荐黑板风格。

- `applyMotion` leaves decoration without text, such as lines, dots and background shapes, on screen instead of giving each its own click, so a cover drawn full of decoration comes in at once. deepseek-flash is recognised as reading images, so it gets `slide_look`. In the deck view, title and subtitle placeholders keep their labels in the header, and empty placeholders keep their colon, ready for text.

  `applyMotion` 不再给没有文字的装饰（线条、圆点、背景图形）单独分配点击，它们一直留在屏幕上，画满装饰的封面会整页一次出现。deepseek-flash 被识别为能看图的模型，可以使用 `slide_look`。读稿视图里，页头中的标题、副标题占位符保留原标签，空占位符保留冒号，提示可以填写文字。

- The presentation assistant can look at slides. A model that takes image input gets the new `slide_look` tool, which shows up to four slides as the show draws them with what to judge (where the eye goes first, overlaps, balance of space, alignment, consistency with the deck), and is asked to look at the slides it changed before finishing. Document tools can now answer with pictures and declare it, so Agent adapters offer them only to models that see images. qwen3.7-plus is recognised as reading images.

  演示文稿助手可以看幻灯片了。能接收图片的模型会拿到新工具 `slide_look`：一次最多看 4 页，按放映效果画成图片，并附上评审要点（视线先落在哪里、有没有重叠、留白是否均衡、是否对齐、与整套是否一致）；系统说明要求结束前看一遍改过的页。文档工具的结果可以带图片并在描述里声明，编排层只把这类工具交给能看图的模型。qwen3.7-plus 被识别为能看图的模型。

- The presentation assistant can draw illustrations itself: an `illustration` object holds SVG markup, which is cleaned of scripts and outside references and placed in proportion inside its frame at once. Where pictures cannot be generated it draws characters and scenes this way, so children's and story decks always show their characters. Picture generation also recognises Qwen API keys on `maas.qianwenaiapi.com`, and a picture that fails is tried again twice.

  演示文稿助手可以自己画插画：`illustration` 对象里写 SVG，清理脚本与外部引用后按比例放进框内，立即显示。不能生成图片时，人物和场景都这样画，儿童与故事课件一定画出主角。生图也能识别 `maas.qianwenaiapi.com` 上的千问密钥，生成失败的图片会再试两次。

- The Qwen provider in AI settings now uses the Qwen AI platform (`maas.qianwenaiapi.com`) and links to its API key page; Alibaba Cloud Model Studio is offered separately as its own provider, so models already set up with its address are still recognised.

  AI 设置中的“通义千问”改用千问 AI 平台（`maas.qianwenaiapi.com`），并链接到它的 API Key 页面；阿里云百炼单列为一个提供商，已按百炼地址配置的模型仍能识别。

## 0.1.0

## 0.0.3

## 0.0.2

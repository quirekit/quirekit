# @quirekit/ai-chat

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

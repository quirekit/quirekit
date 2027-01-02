# @quirekit/md-editor-ai

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Use the Markdown assistant in React with the same document actions and provider settings as Vue. The React and framework-neutral entry points load independently of Vue.

  Markdown 助手提供独立的 React 入口，与 Vue 共用文档操作和服务设置。React 入口和无框架入口均可独立于 Vue 加载。

- React Markdown uses the shared reading styles and components, comment threads and file actions. Open embedded diagrams and tables for editing, review history and choose an export template in the workspace.

  React Markdown 复用阅读样式与组件、批注会话和文件操作。可在工作区编辑内嵌图形及表格、查看历史记录并选择导出模板。

## 0.4.0

### Patch Changes

- Resume interrupted document tasks from a reviewable draft, adjust live plans, stop individual helpers and inspect file reads and model usage. Conversation files can be reused or reparsed, with opt-in retention of originals and local preferences. The editor integrations offer native delivery actions, guarded history for Classic and presentations, and direct insertion of original pictures into slides.

  中断后可先核对续做草稿，执行中可调整计划、停止单个子任务，并查看附件读取范围和模型用量。会话资料可复用、重新解析，原件和偏好可按需保存在本机。各编辑器按自身能力提供保存或下载操作，Classic 与演示文稿支持核对版本后回退连续修改，演示文稿还可直接插入聊天原图。

- Editor toolbars, context menus and embedded workspaces now use consistent names and icons for common actions. Touch menus keep file details and explain unavailable actions. Markdown supports arrow-key navigation through the style selector, Classic keeps the return action available in narrow review previews, and cutting selected OFD text removes the selection and supports undo.

  编辑器的工具栏、右键菜单和嵌入工作区统一了常用操作的名称与图标。触控菜单保留文件信息并说明不可用原因。Markdown 可用方向键在文字样式与相邻按钮间移动，Classic 窄屏只读预览可直接返回审阅，OFD 剪切正文选区后会移除原文并支持撤销。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- Offer model providers as plugins in the AI settings. The built-in plugins add Kimi, Zhipu GLM, SiliconFlow and Volcano Ark (Doubao) beside DeepSeek, Qwen, MiMo, OpenAI and Anthropic, each with a link to the page where people create a key; a provider added without a model takes the first model ticked from its list. `quireAiOpenRouterProvider()` adds OpenRouter with account sign-in, and hosts pass the plugins they want through `providers`.

  AI 设置里的模型服务商改为插件：内置插件在 DeepSeek、通义千问、MiMo、OpenAI、Anthropic 之外新增 Kimi、智谱 GLM、硅基流动、火山方舟（豆包），每家都带创建 API Key 的页面链接；没有填模型的服务商，用模型列表里第一个勾选的模型。`quireAiOpenRouterProvider()` 提供带账号登录的 OpenRouter，宿主通过 `providers` 选择要启用的插件。

- Saving model settings no longer reloads the page. The settings handle holds the newly saved connection, and the Classic, MD Editor and presentation assistants switch their open conversations to the new models in place, keeping what each conversation shows; a request that is running finishes first. Hosts that pass their own `reconnect` keep it.

  保存模型设置不再刷新页面。设置句柄保存后即持有新的连接，Classic、MD Editor 与演示文稿助手打开的对话就地换上新模型，保留当前对话内容；正在运行的请求结束后再切换。传入自己 `reconnect` 的宿主保持原有行为。

- The Markdown editor lets a panel widen or take the start of the page with the document beside it, through the panel's `layouts` and `setLayout`, and its assistant offers the side, wide and full-page layouts. The Classic assistant offers a wide layout that widens the right sidebar while it shows.

  Markdown 编辑器允许面板经 `layouts` 与 `setLayout` 加宽，或占据页面左侧、文档在旁预览，其 AI 助手提供侧边、宽屏与整页三种布局。Classic 的 AI 助手提供宽屏布局，显示时加宽右侧栏。

- Keep the AI conversations of each document. A new conversation no longer discards the previous one: the panel title switches between the document's conversations, which can be searched, renamed, pinned and deleted, and each conversation continues its own model memory after a reload. A status line shows the thinking level and how much of the model's context the conversation uses. Markdown and slide editors mount the assistant through one shared `mountQuireAiDocumentPanel()`; MD Editor keeps conversations when the host passes `documentKey`.

  AI 对话按文档保存。新建对话不再丢弃之前的对话：面板标题可切换本文档的对话，并支持搜索、改名、置顶和删除；刷新后每个对话都接着自己的模型记忆继续。状态栏显示思考强度和对话占用的上下文比例。Markdown 与演示文稿编辑器改用同一个 `mountQuireAiDocumentPanel()` 装配助手；MD Editor 在宿主传入 `documentKey` 时保存对话。

## 0.1.0

### Patch Changes

- Refresh the document chat workspace in Classic and Markdown editors. Suggested tasks lead into an editable draft, and queued requests share the composer with model controls. Change reviews distinguish old and new text and let readers inspect accompanying formatting. Desktop text bubbles keep their copy action alongside the message, and the jump-to-latest button appears only when there is content below.

  更新 Classic 和 Markdown 编辑器的文档对话面板。任务建议可直接填入草稿，待发送请求和模型控件共用输入区。审阅卡区分修改前后的文字，附带的格式明细可展开查看。桌面端文字气泡的复制操作移到消息旁，只有下方还有内容时才显示回到最新按钮。

- Use a single outlined round speech bubble for the chat launcher and panel heading in the Classic and Markdown editors, including while the panel loads.

  Classic 和 Markdown 编辑器的聊天入口与侧栏标题统一使用空心圆形对话气泡，加载时也显示同一图标。

## 0.0.3

## 0.0.2

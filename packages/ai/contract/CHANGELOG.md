# @quirekit/ai-contract

## 0.1.0

### Patch Changes

- The Markdown document assistant now knows the editor's blocks beyond plain Markdown: callouts, collapsible blocks, highlight blocks, definition lists, formulas and footnotes are listed with their syntax, and agents use them where the content calls for them. Flowcharts and mind maps can be written by headless agents without a renderer; editors draw a missing preview when they show the figure.

  Markdown 文档助手现在了解编辑器在普通 Markdown 之外的块：提示框、折叠块、高亮块、定义列表、公式和脚注都附带写法说明，Agent 会按内容选用。没有渲染器的无头 Agent 也能写入流程图和思维导图，编辑器显示时会现场画出缺少的预览图。

- Agent commands can declare the host ports they need with `requires`, and the AI core offers them only when the host provides those ports. Flowchart and mind map commands require their renderers, so headless hosts without a renderer no longer offer commands that always fail; agents draw those figures as Mermaid there.

  智能体命令可以用 `requires` 声明所需的宿主端口，宿主提供了这些端口时 AI 核心才会提供该命令。流程图与思维导图命令需要各自的渲染器，没有渲染器的无界面宿主不再提供注定失败的命令，智能体在那里改用 Mermaid 画这些图。

## 0.0.3

## 0.0.2

### Patch Changes

- Preserve zero numbering starts through LitAST, DOCX parsing and regeneration, Classic commands, previews and AI format values. Keep instance and replacement-level starts distinct, restore pending main-body sequence identities through validated revision preservation, and keep accepted range-format no-ops from being retried per paragraph. Pending style-bound or auxiliary-story numbering remains outside this preservation path.

  打通 LitAST、DOCX 解析与再生成、Classic 命令、预览及 AI 格式值的零起点，分别保留实例和完整层级的起点；通过校验后的修订保留数据恢复待审正文序列身份，并防止成功无变化的范围格式被拆成逐段重试。该保留路径尚不支持编号样式消费者或辅助 Story 的待审编号。

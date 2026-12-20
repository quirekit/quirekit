# @quirekit/ai-contract

## 0.4.0

### Patch Changes

- Document assistants can pause for answers, show plan and helper progress, and read selected sections of locally extracted reference files. Users can preview and reuse files and recover them with queued or failed prompts. Supported editors offer page-level reads and optional visual checks, including PowerPoint click states. Opening conversation history respects saved approval settings.

  文档助手可通过问题卡收集答案并继续原任务，展示计划和子任务进度，按需读取本地提取的参考资料。用户可预览、再次引用文件，取回排队或失败的请求时也能恢复附件。支持的编辑器可按页读取和按需查看页面图像，演示文稿可检查指定点击后的画面。打开历史会话时会保留已保存的授权选择。

- The presentation assistant can check a deck or a range for unfinished text, inconsistent titles and chart labels, broken number and unit pairs, font substitution risks, and PPTX issues. Generated slides reuse native layouts and editable placeholders. Stacked columns and bars no longer offer incompatible outside-end labels.

  演示文稿助手支持按整稿或页段审查待补文字、标题与图表标签差异、数字和单位断行、字体替换风险及 PPTX 文件问题。生成的幻灯片可以复用原生版式和可编辑占位符。堆积柱形图和条形图不再提供不兼容的外侧末端标签位置。

- The presentation assistant chooses layouts based on what the evidence shows and can consult six editable examples on demand. It can emphasize a key figure, flag competing metrics, underfilled cards and repeated layouts, and report the width or height needed to fit overflowing text.

  演示文稿助手会根据内容关系选择版式，按需参考六个可编辑的整页范例。指标组可突出关键数字。审稿时会提示多个指标争夺焦点、卡片留白过多和连续重复的构图，并在文字溢出时给出所需的宽度或高度。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The AI runtime adds a slide engine at `@quirekit/ai-runtime/slides`. Presentation editors connect through a small document port and describe their own commands; the model reads slides, shapes, tables and chart data with stable ids, and changes them with the same `document_read`, `document_edit` and `document_help` tools, approval reviews and chat panel as the other editors.

  AI 运行时新增幻灯片引擎 `@quirekit/ai-runtime/slides`。演示文稿编辑器通过一个文档端口接入并自行描述命令；模型以稳定的 ID 读取幻灯片、形状、表格和图表数据，并沿用与其他编辑器相同的 `document_read`、`document_edit`、`document_help` 工具、审阅流程和聊天面板进行修改。

- The AI assistant can change text case, add or remove phonetic guides, set drop caps with their lines, font and distance, and read, create, change and apply character styles by name.

  AI 助手可以更改大小写、添加或删除拼音指南、按行数、字体和距离设置首字下沉，并按名称读取、新建、修改和套用字符样式。

- Slide review now checks three principles a deck keeps across slides: content painted in a colour outside the design language, a slide with more than five text sizes, and a content title sitting away from where the deck's other content titles sit. New deck measures profile how a deck looks (area-weighted colour bins, composition skeletons, page tones), score how different two decks look and how consistent one deck is with itself, for evaluating the style library.

  审稿新增三条整套稿件应守的原理：内容用了设计语言之外的颜色、一页字号超过五级、内容页标题偏离其他内容页的位置。新增整套稿件的风格测量：按面积加权的色彩分布、构图骨架和页面明暗，可以计算两套稿件的区分度和一套稿件的一致性，用于评测风格库。

- Described slide commands can mark themselves as planning: they record a plan or a choice beside the slides, such as a storyline, a brief or design directions, and a call made only of them applies without a review card. Confirming a storyline before the deck has a look now asks the assistant for design directions first.

  幻灯片的描述命令可以标记为“规划类”：它们只在幻灯片之外记录计划或选择，例如故事线、简报和设计方向，只含这类命令的修改不再出审批卡片。稿件还没定样子时，确认故事线会先让助手给出设计方向。

- The presentation assistant now reads and judges slide animation. The deck view lists each slide's show click by click, naming whole items by their unit ids, and design notes point out too many clicks, an item that comes in piece by piece, a box shown empty or after its text, animated furniture and content that comes in against the reading order. `applyMotion` brings a hand-drawn slide in one idea per click, as its structure reads: each item of repeated items, each card with its text, each other piece, with the header, furniture and joining lines staying on screen. Commands that declare `group`, such as `addShapeAnimation` and `clearShapeAnimations`, accept a unit or item id and act on all its shapes together.

  演示文稿助手开始读懂并评判动画。读稿视图逐页列出按点击排列的出场顺序，整项出场时写成单元 id；设计提示指出点击太多、一项分几次出场、底框先空着出现或晚于文字出现、版式元素被设了动画、出场顺序与阅读顺序相反。`applyMotion` 对手工排版的页按页面结构分块，一个意思一次点击：重复单元的每一项、每张卡片连同文字、其他内容各一块，页头、版式元素和连线留在屏幕上。声明了 `group` 的命令（如 `addShapeAnimation`、`clearShapeAnimations`）可以直接指向单元或单项，整组一起处理。

- The presentation assistant now judges how a slide uses its space. The layout check reports a straight line running through drawn text, such as an axis left under a new heading, and design notes point out a long line that joins nothing, an empty box, a card its content fills only partly, repeated items of different sizes or spacing, and the top or bottom of the body left empty while the content crowds the other end. Edges that almost line up inside one item are no longer noted.

  演示文稿助手开始判断页面空间用得好不好。版面检查会报告穿过文字的直线（例如拆页后压在新标题下的轴线）；设计提示指出不连接任何内容的长线、什么都没装的底框、内容只占一部分的卡片、大小或间距不一的重复单元，以及正文区上方或下方大片空着、内容挤在另一端。同一单元内部的近似对齐不再提示。

- The presentation assistant now reads what each slide shows instead of a flat list of shapes. The deck view lists the header, then the content in reading order: items that repeat one structure, such as a timeline's columns, a row of cards or a numbered list, as one unit with a line per item and the lines that join them; boxes and panels with what they hold; and the furniture repeated on other slides on one line. Straight lines such as axes and arrows now appear in the view, shapes without text are named by their form, and `delete` removes a whole unit with its lines, or one item of it.

  演示文稿助手开始按页面结构读稿，不再只看平铺的形状清单。读稿视图先列页头，再按阅读顺序列内容：结构相同、重复出现的项（时间轴的各列、一排卡片、编号列表）合成一个单元，每项一行，并写出串起它们的轴线或箭头；底框和面板连同里面的内容一起列出；各页重复的版式元素收成一行。轴线、箭头等直线现在出现在视图里，没有文字的形状按绘制形状命名；`delete` 可以删除整个单元（连同连线）或其中一项。

- Slide editor commands can carry a `label` for people. Review cards name a described command's change with it, followed by the text it writes, instead of the English description the model reads.

  幻灯片编辑器的命令可以带给人看的名称 `label`。审阅卡片用它和写入的文字命名改动，不再显示给模型看的英文说明。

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

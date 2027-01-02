# @quirekit/extension-authoring

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- The AI asks before it accepts or rejects tracked changes in revision editing, and the review card says which: accept or reject, whose and what. Pictures, formulas, fields and note references inserted or deleted pending review show so in the document the AI reads, as text does, and a command on an object already deleted pending review says it awaits the user's decision.

  修订编辑模式下，AI 接受或拒绝修订前先请求批准，预览卡写明接受还是拒绝、是谁的、是哪种修订。待插入、待删除的图片、公式、域、脚注号在 AI 读到的文档里和文字一样带修订标记；命令打到已经待删的对象上时，提示已经待审、需要用户决定。

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Agent commands can declare the host ports they need with `requires`, and the AI core offers them only when the host provides those ports. Flowchart and mind map commands require their renderers, so headless hosts without a renderer no longer offer commands that always fail; agents draw those figures as Mermaid there.

  智能体命令可以用 `requires` 声明所需的宿主端口，宿主提供了这些端口时 AI 核心才会提供该命令。流程图与思维导图命令需要各自的渲染器，没有渲染器的无界面宿主不再提供注定失败的命令，智能体在那里改用 Mermaid 画这些图。

- Add reusable OFD extensions with `Extension.create()`, configuration, inheritance, instance-local lifecycle state, described commands and atomic command chains. Share engine-neutral configuration and command-description contracts with Classic and MSFE while preserving existing APIs and source-preserving OFD transactions. Command descriptions prepare OFD for AI integration without exposing model tools yet.

  OFD 新增 `Extension.create()`、配置继承、实例独立生命周期状态、自描述命令和原子命令链。与 Classic、MSFE 复用无引擎依赖的配置及命令描述合同，同时保留旧接口与原件保留事务。命令描述为 OFD AI 接入提供基础，本轮尚未开放模型工具。

- Move the Word sort key parsing and ordering to `@quirekit/extension-authoring` (`readTextSortValue`, `orderTextSortItems`, re-exported under the Word names by `@quirekit/classic-table-model`), and add paragraph sorting to OFD (`sortOFDFlowParagraphs`, `textFlow.sortParagraphs`).

  将 Word 排序关键字的解析与排序移到 `@quirekit/extension-authoring`（`readTextSortValue`、`orderTextSortItems`，`@quirekit/classic-table-model` 以原 Word 名称再导出），并为 OFD 新增段落排序（`sortOFDFlowParagraphs`、`textFlow.sortParagraphs`）。

- Four editor-independent helpers are now published: `@quirekit/extension-authoring` for extension options and command descriptions, `@quirekit/field-formula` for field codes and table formulas, `@quirekit/pointer` for counting consecutive clicks, and `@quirekit/seal` for drawing seal and name-stamp artwork as SVG or PNG.

  四个与编辑器无关的工具包开始发布：`@quirekit/extension-authoring` 处理扩展选项与命令说明，`@quirekit/field-formula` 解析域代码并计算表格公式，`@quirekit/pointer` 统计连续点击次数，`@quirekit/seal` 把印章与名章的外观画成 SVG 或 PNG。

- Move the hyperlink target and display-text policy (`normalizeLinkHref`, `isAllowedLinkHref`, `normalizeLinkDisplayText` and their limits) into the editor-neutral `@quirekit/extension-authoring`, so the OFD editor validates links exactly like Classic. `@quirekit/extension-link` re-exports them unchanged.

  把超链接地址与显示文字策略（`normalizeLinkHref`、`isAllowedLinkHref`、`normalizeLinkDisplayText` 及其上限）移入不依赖编辑器的 `@quirekit/extension-authoring`，OFD 编辑器与 Classic 使用同一校验。`@quirekit/extension-link` 原样再导出。

- Move the horizontal-rule presets and style normalization to `@quirekit/extension-authoring` (re-exported unchanged by `@quirekit/extension-horizontal-rule`), and add `EditorHorizontalRuleGallery`, `EditorSymbolPicker` and `editorSymbolGroups` to `@quirekit/editor-ui`, the Classic divider gallery and symbol picker for editors that do not use ProseMirror.

  将分隔线预设与样式规范化移到 `@quirekit/extension-authoring`（`@quirekit/extension-horizontal-rule` 原样再导出），并在 `@quirekit/editor-ui` 新增 `EditorHorizontalRuleGallery`、`EditorSymbolPicker` 与 `editorSymbolGroups`，供不使用 ProseMirror 的编辑器复用 Classic 的分隔线图库与符号面板。

# @quirekit/office-kit-pptx-editor

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Preserve other worksheets, formatting and unrelated formulas when editing supported embedded chart data. Unsafe edits keep the presentation and draft intact. Restore keyboard focus when the chart sheet closes, wrap long SmartArt labels in reconstructed diagrams, and honor native group delays and imported straight motion paths in step playback.

  编辑受支持的图表数据时，保留内嵌工作簿的其他工作表、格式和无关公式。无法安全写入时保留原稿与草稿。关闭数据窗口后键盘焦点回到幻灯片。重排 SmartArt 时长标签自动换行，分步播放支持原生动画组延时和导入的直线运动路径。

## 0.4.0

### Patch Changes

- Merge presentation revisions from a common original in Review and qo. Identify conflicting shapes, including members of groups and Strict presentations. Hosts can connect versioned storage and undo local changes while retaining independent edits by others.

  编辑器审阅和 qo 支持从共同底稿合并修订，定位冲突对象，包括组合成员和 Strict 文稿。宿主可接入版本存储，撤销本地操作时保留他人对不同对象的修改。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The PPTX editor ships for the first time: `@quirekit/pptx-editor` opens, edits, presents and saves `.pptx` files in the browser, with an optional AI assistant in `@quirekit/pptx-editor/ai` and one stylesheet in `@quirekit/pptx-editor/styles.css`. The maintained Office Kit packages it builds on are published under MIT: `@quirekit/office-kit-pptx` reads and writes decks, `@quirekit/office-kit-pptx-preview` draws slides and `@quirekit/office-kit-pptx-editor` merges decks and plays animations.

  演示文稿编辑器首次发布：`@quirekit/pptx-editor` 在浏览器里打开、编辑、放映并保存 `.pptx`，可选的 AI 助手在 `@quirekit/pptx-editor/ai`，样式统一为 `@quirekit/pptx-editor/styles.css`。它所依赖的 Office Kit 维护版以 MIT 许可发布：`@quirekit/office-kit-pptx` 读写稿件，`@quirekit/office-kit-pptx-preview` 绘制幻灯片，`@quirekit/office-kit-pptx-editor` 合并稿件并播放动画。

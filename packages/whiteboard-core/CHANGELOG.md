# @quirekit/whiteboard-core

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Lasso strokes and choose Add linked text, or put a paragraph from an AI note on the board. Search for the text after reopening the file and choose Locate source to select the original objects. Only the chosen paragraph is copied.

  用套索圈选笔迹后可添加关联文字，也可以从 AI 笔记中把一个段落放回白板。重新打开文件后，搜索文字并选择「定位原迹」即可找到原对象。其他笔记仍保留在本机。

- Export selected note passages and tables as editable Block backups or Word documents. Compare a previously edited copy with the note, check the original handwriting beside the preview, and keep manual text and checkbox changes when saving a new copy.

  白板笔记可按段落和整表生成可编辑的块文档备份或 Word 文档。对照已编辑的副本时，可在预览旁查看原迹。另存副本默认保留手动修改的文字和待办勾选。

- Select an original stroke in the note comparison view to correct its passage. The editor checks every linked object's revision before moving the caret.

  在校对视图点击原笔迹即可修改对应段落。定位前逐一核对段落关联的所有原件版本。

- Export a private note with just its cited objects and images. Preview the file, keep only the note or append its originals as an undoable page with an editable local copy.

  支持将私有笔记和引用的原稿对象、图片一起导出。导入时可预览并只保存笔记，也可把原稿追加为可撤销的新页，继续校对本机副本。

- Whiteboard note recognition now checks the complete request size, splits large pages, and links each line to its strokes. Retry a failed region without resending completed work. The editor keeps the source in view during review. Hosts can run the same recognition session without a window.

  白板整理手稿时会检查完整请求大小，按版面分区识别大页，并保留每行与原笔迹的关联。某一区识别失败后可单独重试。校对时原稿会避开笔记面板。宿主也能在无窗口环境中使用同一套识别流程。

- Export an editable whiteboard note with its task states and references, or share a readable Markdown copy. Preview a note before importing it. Place text from multiple selected paragraphs beside the original strokes and undo it in one step.

  白板笔记可以导出为保留勾选状态和原迹关联的可编辑文件，或直接阅读的 Markdown。导入前可以预览。跨段选中文字后可以批量放回原稿旁，一次撤销。

- Select replacement strokes when a note loses its source. Preview the affected references and save a separate copy while preserving the original note and drawing.

  笔记原迹失效时，可选中新笔迹，先核对受影响的引用，再另存关联副本。原笔记和白板保持不变。

## 0.5.0

### Patch Changes

- Configure trusted whiteboard extensions in standalone, Vue and React workspaces. Add drawing tools, portable brushes, atomic commands, scoped tasks and file adapters. Keep the standard palette by default and leave tablet page controls accessible while drawing.

  独立工作区、Vue 和 React 可装配白板扩展，支持自定义工具、可移植笔迹、原子命令、限定范围的任务及文件读写。默认保留原工具组，平板绘图时可直接使用翻页栏。

- Whiteboard extensions can run cancellable tasks on the current page or selection and link results back to unchanged source objects. The AI runtime can organize an isolated snapshot into paragraphs and tasks using the configured vision model.

  白板扩展可针对当前页或选区执行可取消的任务，并从结果定位到尚未变动的原稿对象。AI 运行时可通过已配置的视觉模型，将独立快照整理为段落和待办。

- The default whiteboard now includes five brushes. Install ArtisticBrushes from @quirekit/whiteboard-pro for the other nine. New fountain and ink brush strokes carry portable contours. Unavailable textures use a simplified preview and keep their original samples.

  默认白板提供五种画笔。安装 @quirekit/whiteboard-pro 的 ArtisticBrushes 可使用另外九种。新画的毛笔和钢笔笔迹会保留笔锋轮廓。未安装纹理笔刷时显示简化笔触，原始采样保留。

- Keep the last shape tool within reach after drawing on a compact whiteboard. Hosts can follow tool and brush changes with the toolUpdate event.

  紧凑白板画完箭头或图形后，底栏保留刚用过的工具。宿主可通过 toolUpdate 事件同步当前工具和笔刷。

- Whiteboard plugins can use `addWritingAreas` to keep each stroke inside its starting cell. Strokes started outside the cells leave no mark. The same boundaries apply to live ink, saved strokes and exported images.

  白板插件可用 `addWritingAreas` 划定书写格。格外起笔不留墨，格内起笔写到格边就停。书写预览、保存的笔迹和导出图片都保留相同的边界。

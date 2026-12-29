# @quirekit/whiteboard-core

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

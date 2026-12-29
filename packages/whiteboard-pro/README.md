# @quirekit/whiteboard-pro

This MIT compatibility package preserves existing imports. It re-exports the implementation in `@quirekit/whiteboard-editor`. The editor includes all 14 brushes by default. For workshops, the collaboration client and diagram conversion, pass `whiteboardExtensions` to the workspace. Cross-device collaboration requires a host-provided server.

本包按 MIT 许可保留已有导入路径，直接复用 `@quirekit/whiteboard-editor` 的实现。编辑器默认提供 14 种笔刷。将 `whiteboardExtensions` 传给工作区可以同时启用工作坊、协作客户端和图表转换。跨设备协作需要宿主提供中继服务。

```ts
import { whiteboardExtensions } from "@quirekit/whiteboard-editor/extensions";

const options = { extensions: whiteboardExtensions };
```

| Previous import / 原入口 | Current import / 推荐入口 |
| --- | --- |
| `proExtensions` | `whiteboardExtensions` from `@quirekit/whiteboard-editor/extensions` |
| `WhiteboardPro` | `WhiteboardExtras` from `@quirekit/whiteboard-editor/extensions` |
| `@quirekit/whiteboard-pro/brushes` | `@quirekit/whiteboard-editor/brushes` |
| `@quirekit/whiteboard-pro/workshop` | `@quirekit/whiteboard-editor/workshop` |
| `@quirekit/whiteboard-pro/collaboration` | `@quirekit/whiteboard-editor/collaboration` |
| `@quirekit/whiteboard-pro/conversion` | `@quirekit/whiteboard-editor/conversion` |

[Plugin catalog](https://docs.quirekit.com/en/whiteboard/plugins) · [插件目录](https://docs.quirekit.com/whiteboard/plugins) · [MIT](./LICENSE.md)

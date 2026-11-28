# @quirekit/pointer

[English](./README.md) | 简体中文

Classic 与 OFD 视图共用的连续点击计数。该包不依赖文档模型、DOM、框架或编辑器状态。

```ts
import { createQuirePointerClickTracker } from "@quirekit/pointer";

const tracker = createQuirePointerClickTracker();
const count = tracker.resolveClickCount(event);
tracker.reset();
```

浏览器 `detail > 1` 时保留原生次数；否则按 500 毫秒、6 CSS 像素内的连续点击判断，回退最多三击。
调用方可以通过 `intervalMs`、`distancePx` 配置阈值。`snapshot()` 读取最近的点击状态。
视图负责事件监听、跨输入会话保留计数，以及在拖动、键盘输入和取消后调用 `reset()`。
词、段落或表格单元格的选择范围由各编辑器的语义层解释，计数器不执行文档命令。

`@quirekit/view-engine` 保留既有函数与类型的再导出；独立编辑器可直接依赖本包。

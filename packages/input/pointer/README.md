# @quirekit/pointer

English | [简体中文](./README.zh-CN.md)

Continuous click tracking shared by Classic and OFD views, without document-model, DOM, framework or editor-state dependencies.

```ts
import { createQuirePointerClickTracker } from "@quirekit/pointer";

const tracker = createQuirePointerClickTracker();
const count = tracker.resolveClickCount(event);
tracker.reset();
```

Native browser counts greater than one take precedence. Otherwise, successive clicks within 500 milliseconds and 6 CSS pixels form a series, capped at three in the fallback path.
Configure thresholds with `intervalMs` and `distancePx`; read the latest click state with `snapshot()`.
The host view owns listeners, preserves the tracker across input sessions, and resets it on dragging, keyboard input or cancellation.
Editor semantics resolve word, paragraph or table-cell ranges; this package does not run document commands.

`@quirekit/view-engine` retains its existing function and type re-exports. Independent editors can depend on this package directly.

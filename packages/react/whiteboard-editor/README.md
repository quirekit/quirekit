# @quirekit/whiteboard-editor-react

English | [简体中文](./README.zh-CN.md)

Embed a board with its toolbar in a React 18 or 19 app. Mount this component in the browser and draw a stroke to see the unsaved indicator.

```sh
pnpm add @quirekit/unocss-preset @quirekit/editor-ui-react @quirekit/whiteboard @quirekit/whiteboard-editor-react
```

```tsx
import { useState } from "react";
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { WhiteboardEditor } from "@quirekit/whiteboard-editor-react";
import "@quirekit/unocss-preset/quirekit.css";
import "@quirekit/editor-ui-react/styles.css";
import "@quirekit/whiteboard-editor-react/styles.css";

/** @returns A meeting board with an unsaved indicator. */
export default function MeetingBoard() {
  const [board] = useState(() => createWhiteboardDocument("meeting-42", "Meeting"));

  return <WhiteboardEditor document={board} locale="en" height={560} />;
}
```

Use `onReady` to get the workspace and `onChange` to track edits. Call `snapshot()` on the workspace when saving. Keep the `document` reference stable. A new object opens the board again.

[Components](https://docs.quirekit.com/en/whiteboard/components) · [Save and reopen](https://docs.quirekit.com/en/whiteboard/save) · [Plugin catalog](https://docs.quirekit.com/en/whiteboard/plugins) · [Develop a plugin](https://docs.quirekit.com/en/whiteboard/extensions)

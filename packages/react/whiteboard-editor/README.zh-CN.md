# @quirekit/whiteboard-editor-react

[English](./README.md) | 简体中文

在 React 18 或 19 应用里使用带工具栏的白板。把下面的组件放在浏览器页面里，画一笔，工具栏会提示有未保存的修改。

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

/** @returns 带未保存提示的会议白板。 */
export default function MeetingBoard() {
  const [board] = useState(() => createWhiteboardDocument("meeting-42", "周会"));

  return <WhiteboardEditor document={board} locale="zh-CN" height={560} />;
}
```

通过 `onReady` 取得工作区实例，`onChange` 通知有修改。保存时在实例上调用 `snapshot()`。保持 `document` 引用稳定，传入新对象会重新打开白板。

[组件接入](https://docs.quirekit.com/whiteboard/components) · [保存与重新打开](https://docs.quirekit.com/whiteboard/save) · [插件目录](https://docs.quirekit.com/whiteboard/plugins) · [开发插件](https://docs.quirekit.com/whiteboard/extensions)

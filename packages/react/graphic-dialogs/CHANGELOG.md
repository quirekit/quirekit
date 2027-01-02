# @quirekit/graphic-dialogs-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Embedded data views use the host language and the same compact dialog layout in Vue and React. In a text diagram, Escape closes source search without discarding the draft. Closing or replacing a React graphic editor releases its document selection once.

  嵌入的多维表格沿用宿主语言，Vue 与 React 共用窄屏弹窗布局。编辑文本绘图时，按 Esc 可关闭源码搜索并保留草稿。关闭或切换 React 图形编辑器时，原文档选区只释放一次。

- Block, Markdown, OFD and presentation hosts load React diagram editors through one lazy entry. Closing a dialog or replacing its document releases the captured target once.

  块编辑器、Markdown、OFD 和演示文稿共用按需加载的 React 图形编辑入口。关闭对话框或更换文档时只释放一次编辑目标。

- The public editor styles now include their embedded drawing workspaces. OFD and PDF diagram dialogs use the diagram theme so the document accent does not change a saved image.

  宿主的公开样式入口已包含嵌入式图形工作区。OFD 和 PDF 图形弹窗使用图形主题，宿主强调色不会改变图表保存后的外观。

- Classic, PDF, OFD and presentation editors keep the complete drawing tools. Block Editor and Markdown applications can pass whiteboardExtensions to enable additional tools for a document. React graphic dialogs accept the same preset.

  Classic、PDF、OFD 和演示文稿编辑器继续提供完整的白板工具。块编辑器和 Markdown 宿主可用 whiteboardExtensions 为当前文档添加插件，React 图形弹窗也支持传入同一套配置。

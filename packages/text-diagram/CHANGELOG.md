# @quirekit/text-diagram

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Upgrade Mermaid to 12.4.1. Mind map labels stay centered in circles, rectangles and hexagons without a patched install.

  升级 Mermaid 到 12.4.1。思维导图在圆形、矩形和六边形中的文字直接居中，安装时不再需要补丁。

## 0.5.0

## 0.4.0

### Patch Changes

- Text diagram and whiteboard hosts may accept a save asynchronously: `commit` can return a promise, and the dialogs keep the draft open until the host has decided.

  文本绘图与白板的宿主可以异步接受保存：`commit` 可返回 Promise，对话框会保留草稿，直到宿主给出结果。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Agents edit Markdown documents more reliably: every operation of a `document_edit` call resolves against the blocks the model read, so a block can be replaced and then appended to or inserted after in the same call, and several `replace_all` operations apply together; `replace` takes `through` to overwrite a range of blocks; reads and edit results name the blocks others changed since the model last saw the document; a block keeps its id when someone types at its start. Containers written as `:::warning` without a space are recognized, `insertPicture` accepts site-relative image addresses such as `/assets/a.png`, and text diagrams sanitize correctly in headless hosts.

  智能体编辑 Markdown 文档更可靠：`document_edit` 一次调用中的所有操作都按模型读到的块解析，同一调用里可以先替换某块再追加或在其后插入，多个 `replace_all` 能一起生效；`replace` 支持 `through` 覆盖一段连续的块；读取和编辑结果会列出自上次查看后被他人修改的块；有人在块首输入时块 ID 保持不变。冒号后不加空格的 `:::warning` 也能识别为提示框，`insertPicture` 接受 `/assets/a.png` 这类站内图片地址，文本图表在无界面环境中也能正确净化。

## 0.0.3

### Patch Changes

- Update DOMPurify to 3.4.17, which fixes published sanitizer bypasses.

  将 DOMPurify 升级到 3.4.17，修复已公开的净化绕过问题。

## 0.0.2

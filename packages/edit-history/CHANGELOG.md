# @quirekit/edit-history

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Versions now record everyone who changed the document since the version before (`contributors`), and version lists name them. `RoomVersions` fills this in by itself; a version store of your own has to keep the field. Comparing a Classic version with the current document also lists differences in formatting, tables, images and the page, which used to be reported as no difference.

  历史版本会记录自上一版本以来修改过文档的所有人（`contributors`），版本列表随之显示他们的名字。`RoomVersions` 会自动填写；自己实现的版本存储需要保存这个字段。Classic 的版本与当前文档对比时，还会列出格式、表格、图片与页面的差别，以前这些会显示为没有差别。

## 0.5.0

## 0.4.0

### Patch Changes

- Classic collaboration records now tell deletions (`text.delete`) and formatting (`text.format` with the changed marks, `block.format`) apart from typing. The Classic history panel matches the Markdown one: avatars, member, type and period filters, a switch for joins and versions, inline diffs of each entry, expandable groups, paging, and a version dialog that compares a version with the current text before restoring it. Its `source` now reads paged records with `@quirekit/edit-history` queries, pages versions and adds `readVersion`. The inline, line and unified diffs move from `@quirekit/md-editor` into `@quirekit/edit-history`, which `@quirekit/md-editor` re-exports.

  Classic 协作记录能区分删除（`text.delete`）和格式修改（带改动格式名的 `text.format`、`block.format`），不再都记成编辑。Classic 历史面板与 Markdown 对齐：头像，按成员、类型、时间筛选，进出与版本开关，每条记录的行内改动对比，分组展开，分页加载，版本对话框先与当前文字对比再恢复。`source` 改为按 `@quirekit/edit-history` 查询分页读取记录、分页读取版本，并新增 `readVersion`。行内、按行与统一格式对比从 `@quirekit/md-editor` 移到 `@quirekit/edit-history`，`@quirekit/md-editor` 继续转出。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2

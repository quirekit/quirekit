# @quirekit/collab-linear

## 0.5.0

## 0.4.0

### Patch Changes

- Classic collaboration records now tell deletions (`text.delete`) and formatting (`text.format` with the changed marks, `block.format`) apart from typing. The Classic history panel matches the Markdown one: avatars, member, type and period filters, a switch for joins and versions, inline diffs of each entry, expandable groups, paging, and a version dialog that compares a version with the current text before restoring it. Its `source` now reads paged records with `@quirekit/edit-history` queries, pages versions and adds `readVersion`. The inline, line and unified diffs move from `@quirekit/md-editor` into `@quirekit/edit-history`, which `@quirekit/md-editor` re-exports.

  Classic 协作记录能区分删除（`text.delete`）和格式修改（带改动格式名的 `text.format`、`block.format`），不再都记成编辑。Classic 历史面板与 Markdown 对齐：头像，按成员、类型、时间筛选，进出与版本开关，每条记录的行内改动对比，分组展开，分页加载，版本对话框先与当前文字对比再恢复。`source` 改为按 `@quirekit/edit-history` 查询分页读取记录、分页读取版本，并新增 `readVersion`。行内、按行与统一格式对比从 `@quirekit/md-editor` 移到 `@quirekit/edit-history`，`@quirekit/md-editor` 继续转出。

- Text typed before a member's first connection is no longer dropped silently: when the first join replaces the placeholder document and discards local work, the session reports `reset` and the work is kept as a recovery branch. The README now asks hosts to keep the editor read-only until the session first reports `status(true)`.

  成员第一次连上之前输入的内容不再被悄悄丢弃：首次加入整体换成房间文档并丢弃了本地改动时，会话照常发出 `reset`，内容另存为恢复分支。说明文档补充约定：宿主应在会话第一次报告 `status(true)` 之前保持编辑器只读。

- The real-time collaboration engine, server rules, and remote cursors are available as separate npm packages. Storage packages provide local, WebDAV, and S3 access, an optional relay, and Vue dialogs for browsing files and resolving save conflicts.

  实时协同内核、服务端规则和远端光标可通过独立的 npm 包接入。存储系列提供本地文件、WebDAV 和 S3 接入、可选的转发服务，以及用于浏览文件和处理保存冲突的 Vue 对话框。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- The real-time collaboration kernel is now published under MIT. `@quirekit/collab-linear` runs server-ordered collaboration with client sessions, rooms, a WebSocket service and a PostgreSQL store; `@quirekit/collab-rules` assembles the rules that feature packages declare into the server runtime; `@quirekit/collab-service` provides the shared server mechanisms; `@quirekit/collaboration-presence` shows other collaborators' carets and selections.

  实时协同内核以 MIT 许可发布。`@quirekit/collab-linear` 提供由服务端排序的多人协同，包含客户端会话、房间、WebSocket 服务和 PostgreSQL 存储；`@quirekit/collab-rules` 把各功能包声明的协同规则装配成服务端运行时；`@quirekit/collab-service` 提供共用的服务端机制；`@quirekit/collaboration-presence` 显示其他协作者的光标和选区。

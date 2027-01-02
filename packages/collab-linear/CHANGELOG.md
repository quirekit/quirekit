# @quirekit/collab-linear

## 0.5.4

### Patch Changes

- Mount remote carets beside the document viewport instead of on the page, so they hide with the document and stay below page-level panels. Linear collaboration also reports the account behind each caret, which lets a host leave out other windows of the same person.

  协作光标改为挂在文档视口旁边，不再挂到整个网页上：文档隐藏时光标一起隐藏，也不会盖住页面上的面板。线性协作同时给出每个光标所属的账号，宿主可以不显示同一个人的其他窗口。

- `LinearSession.withdrawPresence()` takes the member's caret away from the others at once while the session stays connected, for example when the document moves to a background tab. The next `publishPresence()` shows it again.

  新增 `LinearSession.withdrawPresence()`：文档切到后台等情况下，保持连接并立刻让其他人看不到自己的光标，下次 `publishPresence()` 时重新显示。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- A server can now change a live document on a member's behalf with `LinearRoom.edit()`, for example for an assistant or a server-side button. Pass the member's id as `EditorHost.actor` and each such change is one step of their undo history; for everyone else it is an ordinary remote change. `LinearRoom.onCommit` listeners also receive the accepted entries.

  服务端可以用 `LinearRoom.edit()` 代成员修改正在协作的文档，例如助手改写或由服务端处理的按钮。把成员的 id 作为 `EditorHost.actor` 传入后，每次这样的修改都是他撤销历史里单独的一步，对其他人仍是普通的远端修改。`LinearRoom.onCommit` 的监听函数还会收到本次接受的条目。

- Undo now works after you change the alignment, style or other paragraph format of text a collaborator wrote. The undo guard used to refuse it, although nothing they wrote would have been removed.

  给协作者写的段落改过对齐、样式等格式后，现在可以正常撤销。之前撤销保护会误拒，尽管撤销并不会删掉对方写的内容。

- Versions now record everyone who changed the document since the version before (`contributors`), and version lists name them. `RoomVersions` fills this in by itself; a version store of your own has to keep the field. Comparing a Classic version with the current document also lists differences in formatting, tables, images and the page, which used to be reported as no difference.

  历史版本会记录自上一版本以来修改过文档的所有人（`contributors`），版本列表随之显示他们的名字。`RoomVersions` 会自动填写；自己实现的版本存储需要保存这个字段。Classic 的版本与当前文档对比时，还会列出格式、表格、图片与页面的差别，以前这些会显示为没有差别。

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

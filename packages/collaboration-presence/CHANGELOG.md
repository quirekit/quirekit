# @quirekit/collaboration-presence

## 0.5.4

### Patch Changes

- `mountPresenceLayer` accepts `container`, the element that holds the remote carets. The default stays the document viewport's parent.

  `mountPresenceLayer` 支持 `container`，用来指定协作光标挂在哪个元素里；默认仍是文档视口的父元素。

- Mount remote carets beside the document viewport instead of on the page, so they hide with the document and stay below page-level panels. Linear collaboration also reports the account behind each caret, which lets a host leave out other windows of the same person.

  协作光标改为挂在文档视口旁边，不再挂到整个网页上：文档隐藏时光标一起隐藏，也不会盖住页面上的面板。线性协作同时给出每个光标所属的账号，宿主可以不显示同一个人的其他窗口。

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

## 0.4.0

### Patch Changes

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

# @quirekit/storage-relay

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

## 0.4.0

### Patch Changes

- The real-time collaboration engine, server rules, and remote cursors are available as separate npm packages. Storage packages provide local, WebDAV, and S3 access, an optional relay, and Vue dialogs for browsing files and resolving save conflicts.

  实时协同内核、服务端规则和远端光标可通过独立的 npm 包接入。存储系列提供本地文件、WebDAV 和 S3 接入、可选的转发服务，以及用于浏览文件和处理保存冲突的 Vue 对话框。

- Open and save files in the user's own storage through one interface. Plugins cover local folders, files kept in the browser, WebDAV and S3-compatible buckets. A save reports a conflict instead of replacing a file that was changed elsewhere. Vue dialogs let users connect a storage, browse files and resolve conflicts, and a relay you host yourself reaches storages that block web pages.

  通过一套接口打开和保存用户自己存储里的文件。插件支持本地文件夹、浏览器内文件、WebDAV 和 S3 兼容存储桶。文件在别处被修改后，保存会提示冲突，不会直接覆盖。Vue 对话框用于连接存储、浏览文件和处理冲突；可自行部署的转发服务用于访问限制网页跨域的存储。

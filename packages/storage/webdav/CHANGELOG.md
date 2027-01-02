# @quirekit/storage-webdav

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Add `pan123Storage()` for 123pan: users enter their account and an app password from Tools > Third-party mounting, which requires a 123pan membership. Like Nutstore, web pages reach it through the storage relay, and `webdavRelayTargets` now includes it.

  新增 123 云盘插件 `pan123Storage()`：用户填写账号和在“工具中心 → 第三方挂载”中生成的应用密码即可连接，需要 123 云盘会员。和坚果云一样，网页需要经转发服务访问，`webdavRelayTargets` 已包含它。

## 0.4.0

### Patch Changes

- The real-time collaboration engine, server rules, and remote cursors are available as separate npm packages. Storage packages provide local, WebDAV, and S3 access, an optional relay, and Vue dialogs for browsing files and resolving save conflicts.

  实时协同内核、服务端规则和远端光标可通过独立的 npm 包接入。存储系列提供本地文件、WebDAV 和 S3 接入、可选的转发服务，以及用于浏览文件和处理保存冲突的 Vue 对话框。

- Open and save files in the user's own storage through one interface. Plugins cover local folders, files kept in the browser, WebDAV and S3-compatible buckets. A save reports a conflict instead of replacing a file that was changed elsewhere. Vue dialogs let users connect a storage, browse files and resolve conflicts, and a relay you host yourself reaches storages that block web pages.

  通过一套接口打开和保存用户自己存储里的文件。插件支持本地文件夹、浏览器内文件、WebDAV 和 S3 兼容存储桶。文件在别处被修改后，保存会提示冲突，不会直接覆盖。Vue 对话框用于连接存储、浏览文件和处理冲突；可自行部署的转发服务用于访问限制网页跨域的存储。

- Connect Nutstore, Koofr, Nextcloud and OpenList without looking up a WebDAV address: users enter their account and app password, and the form links to the page that creates one for Nutstore and Koofr. Browsers can remember the sign-in. Drives that accept files only inside folders are no longer mistaken for read-only ones.

  连接坚果云、Koofr、Nextcloud 和 OpenList 时不再需要查找 WebDAV 地址：用户填写账号和应用密码即可，坚果云和 Koofr 的表单直接链接到生成应用密码的页面。浏览器可以记住登录信息。只允许在文件夹里存放文件的网盘，不再被误判为只读。

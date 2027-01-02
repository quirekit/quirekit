# @quirekit/storage

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Storage pickers in Vue and React can now show preferred file locations by name before asking for connection details. Set `preferredLocations` to list common providers first and keep the other configured providers under More options. The QuireCollapsible control exposes its expanded state and works with Enter and Space. Use `quickLocations` to reuse a location that needs no setup and keep its notice visible next to the files.

  Vue 与 React 的文件选择器可以先按名称展示常用位置，选中后再填写连接信息。通过 `preferredLocations` 指定优先显示的服务，其余已配置的服务可在「更多方式」中找到。「更多方式」使用 QuireCollapsible 显示展开状态，支持用回车键和空格键切换。通过 `quickLocations` 可直接进入无需配置的位置，复用已保存的连接，并在文件旁显示提示。

- When a file changes elsewhere, the Vue and React dialogs offer to keep both versions. Expand More options to see the original file details and confirm before overwriting it or discarding your edits.

  原文件更新后，Vue 和 React 对话框优先提供「保留两份」。展开「其他选项」可查看原文件信息，覆盖原文件或放弃当前修改前需要确认。

- The Vue and React file pickers now fit the location chooser to its contents. Supply `locationDetails` by provider ID to show logos on the chooser, connection form and saved locations, and to group preferred locations by cloud or device.

  Vue 和 React 文件选择器的选位界面现在随内容调整高度。可通过 `locationDetails` 按服务 ID 提供图标，在选择位置、连接表单和已添加的位置中识别服务，并将常用位置按网盘和设备分组。

- Add `@quirekit/storage-baidu`, a Baidu Netdisk plugin: users authorize chosen folders or the whole drive in Baidu's own page, and a server relay adds the application's SecretKey to token requests and the client identification to downloads. `@quirekit/storage` gains `openStorageAuthorization` and `storageAuthorizationCallbackPage` for authorization popups, and connect requests carry `storeSecret` so that plugins keep the tokens they obtain; plugins list them in `storedSecrets`. The storage picker offers "Authorize" instead of the sign-in form for storages without secret fields.

  新增百度网盘插件 `@quirekit/storage-baidu`：用户在百度页面授权指定文件夹或整个网盘，服务端中转为令牌请求加上应用的 SecretKey、为下载加上客户端标识。`@quirekit/storage` 新增授权弹窗 `openStorageAuthorization` 与回调页 `storageAuthorizationCallbackPage`，连接请求增加 `storeSecret`，插件用它保存自己取得的令牌，并在 `storedSecrets` 中列出；没有密钥字段的存储在文件选择器中显示“授权访问”，不再打开填写表单。

- Storage dialogs now share connections, folder navigation, save targets and conflict details. React can manage multiple providers or keep the single-connection picker. Long folder paths remain usable on narrow screens.

  存储对话框共用连接管理、文件夹浏览、保存目标和冲突详情。React 支持多种存储连接，也可继续使用单连接选择器。窄屏下的长路径不再挤压文件列表。

## 0.4.0

### Patch Changes

- The real-time collaboration engine, server rules, and remote cursors are available as separate npm packages. Storage packages provide local, WebDAV, and S3 access, an optional relay, and Vue dialogs for browsing files and resolving save conflicts.

  实时协同内核、服务端规则和远端光标可通过独立的 npm 包接入。存储系列提供本地文件、WebDAV 和 S3 接入、可选的转发服务，以及用于浏览文件和处理保存冲突的 Vue 对话框。

- Open and save files in the user's own storage through one interface. Plugins cover local folders, files kept in the browser, WebDAV and S3-compatible buckets. A save reports a conflict instead of replacing a file that was changed elsewhere. Vue dialogs let users connect a storage, browse files and resolve conflicts, and a relay you host yourself reaches storages that block web pages.

  通过一套接口打开和保存用户自己存储里的文件。插件支持本地文件夹、浏览器内文件、WebDAV 和 S3 兼容存储桶。文件在别处被修改后，保存会提示冲突，不会直接覆盖。Vue 对话框用于连接存储、浏览文件和处理冲突；可自行部署的转发服务用于访问限制网页跨域的存储。

- Connect Nutstore, Koofr, Nextcloud and OpenList without looking up a WebDAV address: users enter their account and app password, and the form links to the page that creates one for Nutstore and Koofr. Browsers can remember the sign-in. Drives that accept files only inside folders are no longer mistaken for read-only ones.

  连接坚果云、Koofr、Nextcloud 和 OpenList 时不再需要查找 WebDAV 地址：用户填写账号和应用密码即可，坚果云和 Koofr 的表单直接链接到生成应用密码的页面。浏览器可以记住登录信息。只允许在文件夹里存放文件的网盘，不再被误判为只读。

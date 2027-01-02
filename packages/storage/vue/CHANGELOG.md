# @quirekit/storage-vue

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

- The storage picker no longer selects a storage by itself: without a default folder, choose one first, also when adding a storage of several kinds. Each storage explains itself on hover, and the list follows the order of the host's plugins. Storage inside the browser is now called Browser storage.

  存储选择器不再自动选中某个存储：没有默认文件夹时，先由用户选择；添加存储时有多种可选，也不再预选。悬停在存储上会显示说明，列表按宿主提供的顺序排列。“浏览器内”改名为“浏览器存储”。

- `StoragePicker` accepts `connectNotices`, so a product can explain how it handles files and link to its privacy policy before the user connects a storage.

  `StoragePicker` 新增 `connectNotices`，产品可以在用户连接存储前说明如何处理文件，并链接到自己的隐私政策。

- Users can make a folder the default place for new files with "Set as default" in the storage picker. The new `StorageSave` dialog then only asks for a file name, with "Change" leading to every storage. Hosts store the choice through `records.defaultPlace`; without it the button is not shown.

  存储选择器新增“设为默认”，可以把当前文件夹设为新文件的默认位置。新的 `StorageSave` 小窗只需填写文件名，点“更改”再选择其他存储。宿主通过 `records.defaultPlace` 保存这个选择，没有提供时不显示按钮。

- Mark the default storage with a tag beside its name, and keep "Set as default" visible with an explanation while a storage cannot be opened. The open dialog is now titled "Open from storage".

  默认存储在名称后显示“默认”标签；存储尚未打开时，“设为默认”保持显示并说明原因。打开对话框的标题改为“从存储打开”。

- Load the storage dialog styles together with each dialog, so production builds made from the package source keep the two-column file picker layout.

  存储对话框的样式随各对话框一起加载，直接用源码构建的生产页面也能保持文件选择面板的左右两栏布局。

- New folders can now be created while opening a file, not only while saving, so a folder can be made and set as the default in one place. The cursor now starts in the name field, and New folder is an icon button beside Refresh, apart from Set as default.

  打开文件时也可以新建文件夹，不再只限于保存时；可以建好文件夹后直接设为默认。光标会自动进入名称输入框。“新建文件夹”改为图标按钮，与刷新放在一起，不再和“设为默认”混淆。

- The storage picker shows a failed save, open or connection test beside the footer buttons, so the reason stays next to the action that failed.

  存储选择器把保存、打开或连接测试失败的原因显示在底部按钮旁，紧挨着刚才操作的按钮。

- Storage dialogs now share connections, folder navigation, save targets and conflict details. React can manage multiple providers or keep the single-connection picker. Long folder paths remain usable on narrow screens.

  存储对话框共用连接管理、文件夹浏览、保存目标和冲突详情。React 支持多种存储连接，也可继续使用单连接选择器。窄屏下的长路径不再挤压文件列表。

## 0.4.0

### Patch Changes

- The real-time collaboration engine, server rules, and remote cursors are available as separate npm packages. Storage packages provide local, WebDAV, and S3 access, an optional relay, and Vue dialogs for browsing files and resolving save conflicts.

  实时协同内核、服务端规则和远端光标可通过独立的 npm 包接入。存储系列提供本地文件、WebDAV 和 S3 接入、可选的转发服务，以及用于浏览文件和处理保存冲突的 Vue 对话框。

- On phones, mind maps, flowcharts, whiteboards, data views and text diagrams open in full-screen workspaces with persistent save controls. The spreadsheet function library and column options open from the bottom and let you return without losing the current search or selection. Narrow editors keep more room for the document, slide or drawing. This update also improves color-picker focus, custom table sizes, keyboard navigation for custom slide shows and English drawing controls.

  手机上的思维导图、流程图、白板、多维表格和文本绘图改为全屏编辑，保存或应用按钮保持可见。表格函数库和列选项从底部打开，返回时保留搜索内容或原选区。窄屏下为正文、幻灯片和画布留出更多空间，同时改进选色后回焦、自定义插表、放映列表键盘操作和英文绘图控件。

- Open and save files in the user's own storage through one interface. Plugins cover local folders, files kept in the browser, WebDAV and S3-compatible buckets. A save reports a conflict instead of replacing a file that was changed elsewhere. Vue dialogs let users connect a storage, browse files and resolve conflicts, and a relay you host yourself reaches storages that block web pages.

  通过一套接口打开和保存用户自己存储里的文件。插件支持本地文件夹、浏览器内文件、WebDAV 和 S3 兼容存储桶。文件在别处被修改后，保存会提示冲突，不会直接覆盖。Vue 对话框用于连接存储、浏览文件和处理冲突；可自行部署的转发服务用于访问限制网页跨域的存储。

- Connect Nutstore, Koofr, Nextcloud and OpenList without looking up a WebDAV address: users enter their account and app password, and the form links to the page that creates one for Nutstore and Koofr. Browsers can remember the sign-in. Drives that accept files only inside folders are no longer mistaken for read-only ones.

  连接坚果云、Koofr、Nextcloud 和 OpenList 时不再需要查找 WebDAV 地址：用户填写账号和应用密码即可，坚果云和 Koofr 的表单直接链接到生成应用密码的页面。浏览器可以记住登录信息。只允许在文件夹里存放文件的网盘，不再被误判为只读。

# @quirekit/storage-baidu

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Add `@quirekit/storage-baidu`, a Baidu Netdisk plugin: users authorize chosen folders or the whole drive in Baidu's own page, and a server relay adds the application's SecretKey to token requests and the client identification to downloads. `@quirekit/storage` gains `openStorageAuthorization` and `storageAuthorizationCallbackPage` for authorization popups, and connect requests carry `storeSecret` so that plugins keep the tokens they obtain; plugins list them in `storedSecrets`. The storage picker offers "Authorize" instead of the sign-in form for storages without secret fields.

  新增百度网盘插件 `@quirekit/storage-baidu`：用户在百度页面授权指定文件夹或整个网盘，服务端中转为令牌请求加上应用的 SecretKey、为下载加上客户端标识。`@quirekit/storage` 新增授权弹窗 `openStorageAuthorization` 与回调页 `storageAuthorizationCallbackPage`，连接请求增加 `storeSecret`，插件用它保存自己取得的令牌，并在 `storedSecrets` 中列出；没有密钥字段的存储在文件选择器中显示“授权访问”，不再打开填写表单。

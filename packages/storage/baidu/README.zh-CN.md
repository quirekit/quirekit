# @quirekit/storage-baidu

[English](./README.md) | 简体中文

[`@quirekit/storage`](https://www.npmjs.com/package/@quirekit/storage) 的百度网盘插件。用户登录百度账号，选择允许访问的文件夹或整个网盘，之后可以列出、打开、保存、移动和删除其中的文件。

## 安装

```bash
npm install @quirekit/storage @quirekit/storage-baidu
```

## 准备

1. 在[百度网盘开放平台](https://pan.baidu.com/union/console/applist)创建应用，记下 AppKey 与 SecretKey。
2. 在应用的安全设置里登记授权回调地址，例如 `https://example.com/oauth/callback`。
3. 在这个地址上提供 `storageAuthorizationCallbackPage()` 返回的页面。它与编辑器页面必须同源。

## 使用

百度网盘不接受网页直接访问，换取令牌又需要 SecretKey，所以所有请求都经服务端中转：

```ts
// 服务端：SecretKey 只放在这里
import { createBaiduRelay } from "@quirekit/storage-baidu/server";

const relay = createBaiduRelay({
  basePath: "/api/baidu", appKey, secretKey,
  redirectUris: ["https://example.com/oauth/callback"],
  origins: ["https://example.com"], allow: request => isSignedIn(request)
});

// 网页端
import { baiduNetdiskStorage, baiduRelayFetch } from "@quirekit/storage-baidu";

const storage = createStorage({
  plugins: [baiduNetdiskStorage({ appKey, redirectUri: "https://example.com/oauth/callback" })],
  secrets,
  fetchFor: ({ plugin }) => plugin === "baidu-netdisk" ? baiduRelayFetch("/api/baidu") : fetch
});
```

- 用户点击连接时打开授权弹窗；没有点击时不会弹窗，而是报 `unauthenticated`，界面显示“授权访问”。
- 令牌由插件存入宿主的密钥存储（`storedSecrets`），有效期 30 天，到期前自动续期。
- 只授权了部分文件夹时，根目录只显示通向这些文件夹的目录，其他内容不可见也不可写。
- 保存前先比对版本，保证为 `checked`；百度网盘不能在服务端比对版本。
- 中转只访问网盘的文件接口与下载、上传服务器，给下载请求加上百度要求的客户端标识，不保存令牌。

## 限制

- 网页内只能下载不超过 50MB 的文件，这是平台的规定。
- 普通用户单个文件最大 4GB。
- 应用处于“开发中”时只能小规模测试，正式使用前要在开放平台提交上线审核。

## 许可

[MIT](./LICENSE.md)

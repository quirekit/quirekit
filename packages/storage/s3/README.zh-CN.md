# @quirekit/storage-s3

[English](./README.md) | 简体中文

S3 兼容对象存储的插件，基于 [`@quirekit/storage`](https://www.npmjs.com/package/@quirekit/storage)。可打开一个存储桶或桶内的一个目录，保存时不会覆盖别处的修改。

## 安装

```bash
npm install @quirekit/storage @quirekit/storage-s3
```

## 使用

```ts
import { createStorage } from "@quirekit/storage";
import { s3Storage } from "@quirekit/storage-s3";

const storage = createStorage({ plugins: [s3Storage()], secrets });
const record = await storage.test({
  id: "bucket", plugin: "s3", label: "文档",
  values: { endpoint: "https://s3.us-east-1.amazonaws.com", region: "us-east-1", bucket: "my-documents", accessKeyId }
});
```

密钥项为 `secretAccessKey`，使用临时密钥时还有 `sessionToken`。服务要求桶名写在域名前时，把 `addressing` 设为 `"host"`。`storage.test()` 会用临时文件验证服务是否遵守条件写入。

文件以单次请求上传。移动是先复制再删除原对象，中途失败可能留下两份。

## 在网页中访问

存储桶的跨域规则需要允许网页的来源、`GET, HEAD, PUT, DELETE` 方法和全部请求头，并公开 `ETag`。网页中使用的密钥对使用者可见：请只授予这个存储桶的权限，或发放临时密钥。

## 许可

[MIT](./LICENSE.md)

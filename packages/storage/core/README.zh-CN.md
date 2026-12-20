# @quirekit/storage

[English](./README.md) | 简体中文

用一套接口打开和保存任何存储里的文件。产品只接触连接，每种存储是一个插件。每次写入都要说明预期的现状，因此文件在别处被修改后不会被悄悄覆盖。

## 安装

```bash
npm install @quirekit/storage @quirekit/storage-webdav
```

## 使用

```ts
import { createMemorySecretStore, createStorage, writeStorageFile } from "@quirekit/storage";
import { webdavStorage } from "@quirekit/storage-webdav";

const secrets = createMemorySecretStore();
await secrets.set("work", "password", password);

const storage = createStorage({ plugins: [webdavStorage()], secrets });
const record = await storage.test({
  id: "work", plugin: "webdav", label: "工作",
  values: { url: "https://example.com/dav/", authentication: "password", username: "me" }
});

const connection = await storage.connect(record);
const file = await connection.read("合同/报价单.docx");
const bytes = await file.bytes();

// 文件仍是读到的版本时才写入。
await writeStorageFile(connection, "合同/报价单.docx", changed, {
  condition: { type: "unchanged", version: file.entry.version }
});
```

请保存 `test()` 返回的连接记录。它包含实际测得的能力，不含密钥。密钥留在宿主提供的存储里；内存实现在页面关闭后清空。

## 写入条件

| 条件 | 含义 | 不满足时 |
| --- | --- | --- |
| `absent` | 该路径还没有内容 | `already-exists` |
| `unchanged` | 文件仍是给定的版本 | `conflict`，`error.current` 是存储中的当前文件 |
| `overwrite` | 用户明确选择后直接替换 | |

`capabilities.conditionalWrite` 说明保证程度。`atomic` 由存储在写入的同一步判断。`checked` 由插件在写入前一刻核对，恰好同时发生的修改仍可能丢失。`none` 表示存储没有版本号，`unchanged` 会被拒绝。

所有操作都以 `StorageError` 报错，界面按 `error.code` 选择文案。`outcomeUnknown` 为 true 时，写入可能已经完成；`writeStorageFile()` 会读回文件确认。

## 编写插件

实现 `StoragePlugin`，再用 `@quirekit/storage/testing` 的公共用例验证。`@quirekit/storage/http` 提供 HTTP 类插件共用的请求、错误与探测工具。`memoryStorage()` 是可用于测试的完整存储。

## 许可

[MIT](./LICENSE.md)

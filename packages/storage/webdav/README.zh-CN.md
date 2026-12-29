# @quirekit/storage-webdav

[English](./README.md) | 简体中文

[`@quirekit/storage`](https://www.npmjs.com/package/@quirekit/storage) 的 WebDAV 插件。支持列出、读取、移动和删除文件，保存时不会覆盖别处的修改。

## 安装

```bash
npm install @quirekit/storage @quirekit/storage-webdav
```

## 使用

```ts
import { createStorage } from "@quirekit/storage";
import { webdavStorage } from "@quirekit/storage-webdav";

const storage = createStorage({ plugins: [webdavStorage()], secrets });
```

支持用户名和密码（Basic）、访问令牌和免登录，不支持 Digest。各服务器对条件请求的处理不同，`storage.test()` 会用一个临时文件实际验证，随后删除它。

## 预设服务

用户不必知道 WebDAV 地址。下面的插件只询问该服务需要的内容，有生成应用密码的页面时直接给出链接，可以和 `webdavStorage()` 一起列出：

| 插件 | 用户填写 | 在网页中使用 |
| --- | --- | --- |
| `nutstoreStorage()` | 坚果云账号、应用密码 | 需要转发服务 |
| `koofrStorage()` | Koofr 邮箱、应用密码 | 需要转发服务 |
| `pan123Storage()` | 123云盘账号、应用密码（需要会员） | 需要转发服务 |
| `openListStorage()` | 网站地址、用户名、密码 | 默认设置可直接访问 |
| `nextcloudStorage()` | 网站地址、用户名、应用密码 | 需要转发服务，除非服务器允许你的网页访问 |

`nextcloudStorage({ server })` 和 `openListStorage({ server })` 可以固定服务器地址，用户只填账号。其他服务用 `webdavService()` 创建。

坚果云、123云盘和 Koofr 把 `webdavRelayTargets` 交给转发服务，并按插件选择出口：

```ts
// 服务端
createStorageRelay({ basePath: "/api/storage", targets: webdavRelayTargets, origins, allow });

// 网页端
fetchFor: ({ plugin }) => plugin in webdavRelayTargets ? createRelayFetch({ relay: "/api/storage", target: plugin }) : fetch
```

如果 OpenList 能列出网盘但网页打不开其中的文件，把该存储的 WebDAV 策略设为 `native_proxy`（本机代理）。`https` 网页不能访问只提供 `http` 的服务器。

## 在网页中访问

服务器需要允许网页的来源，允许 `GET, HEAD, PUT, DELETE, OPTIONS, PROPFIND, MKCOL, MOVE` 方法和 `Authorization, Content-Type, Depth, Destination, If, If-Match, If-None-Match, Overwrite` 请求头，不经登录回答 `OPTIONS`，并公开 `ETag`、`Last-Modified` 和 `Retry-After`。无法这样配置时，使用 [`@quirekit/storage-relay`](https://www.npmjs.com/package/@quirekit/storage-relay)。

在浏览器之外使用时，需要传入 XML 解析器：`webdavStorage({ parseXml })`。

## 许可

[MIT](./LICENSE.md)

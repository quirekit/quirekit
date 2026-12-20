# @quirekit/storage-relay

[English](./README.md) | 简体中文

供用户自行部署的转发服务，用于浏览器因跨域规则无法直接访问的存储。它只连接你配置的存储，从不接受请求中给出的地址。

## 安装

```bash
npm install @quirekit/storage-relay
```

## 服务端

`createStorageRelay()` 返回标准的请求处理函数，可用于 Node、Cloudflare Workers 等环境。

```ts
import { createStorageRelay } from "@quirekit/storage-relay/server";

const relay = createStorageRelay({
  basePath: "/api/storage",
  targets: { files: { baseUrl: "https://nas.example.com/dav/" } },
  origins: ["https://app.example.com"],
  allow: async (request, target) => isMember(await readSession(request), target)
});
```

`allow` 决定谁能使用某个目标，必须提供。跨域规则只约束浏览器，不能代替它。使用 `authorize` 时由服务端附加自己的授权，通过 `allow` 的人都会得到这些权限。

转发服务不会离开 `baseUrl`，不跟随跳转，只转发已知的方法和请求头，去掉 Cookie，并限制请求大小与时长。它不记录请求；请确认外层服务也不记录授权头和查询参数。

## 网页端

```ts
import { createRelayFetch } from "@quirekit/storage-relay";

const storage = createStorage({
  plugins, secrets,
  fetchFor: record => record.id === "nas" ? createRelayFetch({ relay: "/api/storage", target: "files" }) : fetch
});
```

连接里仍填写存储自己的地址。不使用 Cookie 时，可用 `token` 提供转发服务所需的身份。

## 许可

[MIT](./LICENSE.md)

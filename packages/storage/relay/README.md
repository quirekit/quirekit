# @quirekit/storage-relay

English | [简体中文](./README.zh-CN.md)

A relay you host yourself for storages that browsers cannot reach because of cross-origin rules. It only contacts the storages you configure and never accepts an address from a request.

## Installation

```bash
npm install @quirekit/storage-relay
```

## Server

`createStorageRelay()` returns a standard request handler for Node, Cloudflare Workers and similar environments.

```ts
import { createStorageRelay } from "@quirekit/storage-relay/server";

const relay = createStorageRelay({
  basePath: "/api/storage",
  targets: { files: { baseUrl: "https://nas.example.com/dav/" } },
  origins: ["https://app.example.com"],
  allow: async (request, target) => isMember(await readSession(request), target)
});
```

`allow` decides who may use a target and is required. Cross-origin rules restrain browsers only and do not replace it. With `authorize` the server adds its own credentials, which gives everyone accepted by `allow` those rights.

The relay stays below `baseUrl`, does not follow redirects, forwards only known methods and headers, removes cookies, and limits the size and duration of requests. It does not log requests; make sure the surrounding server does not log authorization headers or query strings.

## Page

```ts
import { createRelayFetch } from "@quirekit/storage-relay";

const storage = createStorage({
  plugins, secrets,
  fetchFor: record => record.id === "nas" ? createRelayFetch({ relay: "/api/storage", target: "files" }) : fetch
});
```

The connection keeps the storage's own address. `token` supplies an identity for the relay when cookies are not used.

## License

[MIT](./LICENSE.md)

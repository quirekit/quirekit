# @quirekit/storage-webdav

English | [简体中文](./README.zh-CN.md)

WebDAV plugin for [`@quirekit/storage`](https://www.npmjs.com/package/@quirekit/storage). It lists, reads, moves and deletes files, and saves without replacing changes made elsewhere.

## Installation

```bash
npm install @quirekit/storage @quirekit/storage-webdav
```

## Usage

```ts
import { createStorage } from "@quirekit/storage";
import { webdavStorage } from "@quirekit/storage-webdav";

const storage = createStorage({ plugins: [webdavStorage()], secrets });
```

Signing in works with a user name and password (Basic), an access token, or without credentials. Digest is not supported. Servers differ in how they treat conditional requests, so `storage.test()` tries them on a temporary file and deletes it again.

## Ready-made services

Users do not have to know a WebDAV address. These plugins ask only for what the service needs, link to the page that creates app passwords where there is one, and can be listed next to `webdavStorage()`:

| Plugin | The user enters | From a web page |
| --- | --- | --- |
| `nutstoreStorage()` | Nutstore account, app password | Relay required |
| `koofrStorage()` | Koofr email, app password | Relay required |
| `pan123Storage()` | 123pan account, app password (membership required) | Relay required |
| `openListStorage()` | Address of the site, user name, password | Works directly with default settings |
| `nextcloudStorage()` | Address of the site, user name, app password | Relay required unless the server allows your page |

`nextcloudStorage({ server })` and `openListStorage({ server })` fix the address, so that users enter only their account. `webdavService()` creates a plugin for any other service.

For Nutstore, 123pan and Koofr, pass `webdavRelayTargets` to the relay and route by plugin:

```ts
// Server
createStorageRelay({ basePath: "/api/storage", targets: webdavRelayTargets, origins, allow });

// Page
fetchFor: ({ plugin }) => plugin in webdavRelayTargets ? createRelayFetch({ relay: "/api/storage", target: plugin }) : fetch
```

If OpenList lists a drive but its files do not open in a web page, set the WebDAV policy of that storage to `native_proxy`. A page served over `https` cannot reach a server that offers only `http`.

## Access from web pages

The server must allow the page's origin, the methods `GET, HEAD, PUT, DELETE, OPTIONS, PROPFIND, MKCOL, MOVE` and the headers `Authorization, Content-Type, Depth, Destination, If, If-Match, If-None-Match, Overwrite`. It must answer `OPTIONS` without sign-in and expose `ETag`, `Last-Modified` and `Retry-After`. Where this cannot be configured, use [`@quirekit/storage-relay`](https://www.npmjs.com/package/@quirekit/storage-relay).

Outside browsers, pass an XML parser: `webdavStorage({ parseXml })`.

## License

[MIT](./LICENSE.md)

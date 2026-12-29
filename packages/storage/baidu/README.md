# @quirekit/storage-baidu

English | [简体中文](./README.zh-CN.md)

Baidu Netdisk plugin for [`@quirekit/storage`](https://www.npmjs.com/package/@quirekit/storage). Users sign in with Baidu and choose the folders, or the whole drive, that the editor may reach; they can then list, open, save, move and delete files there.

## Install

```bash
npm install @quirekit/storage @quirekit/storage-baidu
```

## Preparation

1. Create an application on the [Baidu Netdisk open platform](https://pan.baidu.com/union/console/applist) and note its AppKey and SecretKey.
2. Register a callback address in the application's security settings, such as `https://example.com/oauth/callback`.
3. Serve the page returned by `storageAuthorizationCallbackPage()` at that address, on the same origin as the editor.

## Usage

Baidu Netdisk refuses requests from web pages, and exchanging tokens needs the SecretKey, so every request goes through a server relay:

```ts
// Server: the SecretKey stays here
import { createBaiduRelay } from "@quirekit/storage-baidu/server";

const relay = createBaiduRelay({
  basePath: "/api/baidu", appKey, secretKey,
  redirectUris: ["https://example.com/oauth/callback"],
  origins: ["https://example.com"], allow: request => isSignedIn(request)
});

// Page
import { baiduNetdiskStorage, baiduRelayFetch } from "@quirekit/storage-baidu";

const storage = createStorage({
  plugins: [baiduNetdiskStorage({ appKey, redirectUri: "https://example.com/oauth/callback" })],
  secrets,
  fetchFor: ({ plugin }) => plugin === "baidu-netdisk" ? baiduRelayFetch("/api/baidu") : fetch
});
```

- A click on connect opens the authorization popup. Without a click there is no popup; the connection fails with `unauthenticated` and the interface offers "Authorize".
- The plugin stores its tokens in the host's secret store (`storedSecrets`). They last 30 days and are renewed before they expire.
- When only some folders are authorized, the root shows just the directories leading to them; everything else is invisible and read-only.
- Saves compare versions right before writing, which gives `checked`; Baidu Netdisk cannot compare versions on its side.
- The relay only reaches the Netdisk file endpoints and its download and upload servers, adds the client identification Baidu requires for downloads, and stores no tokens.

## Limits

- Web pages may only download files up to 50 MB, as the platform requires.
- Regular accounts store files up to 4 GB.
- While the application is "in development", only small-scale testing is allowed; submit it for review on the open platform before real use.

## License

[MIT](./LICENSE.md)

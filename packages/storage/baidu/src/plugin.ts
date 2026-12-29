import { StorageError } from "@quirekit/storage";
import type { StorageConnection, StorageConnectRequest, StoragePlugin } from "@quirekit/storage";
import { createBaiduClient } from "./api/client.js";
import type { BaiduClient } from "./api/client.js";
import { baiduSecrets } from "./auth/tokens.js";
import { openBaiduSession } from "./auth/session.js";
import type { BaiduSession } from "./auth/session.js";
import { createBaiduDirectory, moveBaidu, removeBaidu } from "./operations/manage.js";
import { listBaidu, statBaidu } from "./operations/entries.js";
import { readBaidu } from "./operations/read.js";
import { writeBaidu } from "./operations/write.js";
import { createBaiduScope } from "./scope.js";
import type { BaiduNetdiskStorageOptions } from "./types.js";

/** Endpoint that proves the token works. */
const userEndpoint = "https://pan.baidu.com/rest/2.0/xpan/nas?method=uinfo";

/**
 * @param scope - Granted permissions.
 * @returns Whether files may be changed. An unknown scope is treated as writable; the Netdisk still refuses.
 */
function grantsWrite(scope: string): boolean {
  return scope === "" || /netdisk|write/u.test(scope);
}

/**
 * Proves the authorization. A refused one is replaced while the user's click still allows a popup.
 *
 * @param request - Connect request.
 * @param session - Token owner.
 * @param client - Client with the access token.
 */
async function confirmAccess(request: StorageConnectRequest, session: BaiduSession, client: BaiduClient): Promise<void> {
  try {
    await client.json(userEndpoint, { path: "", changes: false, signal: request.signal });
  } catch (error) {
    if (!(error instanceof StorageError && error.code === "unauthenticated") || !request.interactive) throw error;
    await session.authorize();
    await client.json(userEndpoint, { path: "", changes: false, signal: request.signal });
  }
}

/**
 * Baidu Netdisk, reached after the user authorizes chosen folders or the whole drive. All requests go through
 * the relay of `@quirekit/storage-baidu/server`, which the host wires in with `baiduRelayFetch`.
 *
 * @param options - AppKey and callback address of the registered application.
 * @returns The plugin.
 */
export function baiduNetdiskStorage(options: BaiduNetdiskStorageOptions): StoragePlugin {
  return {
    id: "baidu-netdisk",
    name: { en: "Baidu Netdisk", "zh-CN": "百度网盘" },
    description: {
      en: "Sign in with Baidu and choose the folders this editor may open and save.",
      "zh-CN": "登录百度账号，选择允许打开和保存的文件夹。"
    },
    fields: [],
    storedSecrets: baiduSecrets,
    connect: async (request): Promise<StorageConnection> => {
      const session = await openBaiduSession(request, options);
      const client = createBaiduClient(request, session);
      await confirmAccess(request, session, client);
      const context = { client, scope: () => createBaiduScope(session.tokens().authorizedPaths) };
      return {
        capabilities: { conditionalWrite: "checked", move: "atomic", directories: "native", readOnly: !grantsWrite(session.tokens().scope) },
        list: (path, { cursor, signal } = {}) => listBaidu(context, path, cursor, signal),
        stat: (path, { signal } = {}) => statBaidu(context, path, signal),
        read: (path, readOptions) => readBaidu(context, path, readOptions),
        write: (path, data, writeOptions) => writeBaidu(context, path, data, writeOptions),
        createDirectory: (path, { signal } = {}) => createBaiduDirectory(context, path, signal),
        move: (from, to, { signal } = {}) => moveBaidu(context, from, to, signal),
        remove: (path, { recursive = false, signal } = {}) => removeBaidu(context, path, recursive, signal),
        close: async () => {}
      };
    }
  };
}

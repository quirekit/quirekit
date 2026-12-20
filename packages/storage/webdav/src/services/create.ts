import type { StoragePlugin } from "@quirekit/storage";
import { webdavStorage } from "../plugin.js";
import type { WebdavStorageOptions } from "../protocol/index.js";
import type { WebdavService } from "./types.js";

/**
 * Creates a storage plugin for one WebDAV service.
 *
 * @param service - Address and form of the service.
 * @param options - Options of the WebDAV plugin.
 * @returns Storage plugin.
 */
export function webdavService(service: WebdavService, options: WebdavStorageOptions = {}): StoragePlugin {
  const webdav = webdavStorage(options);
  return {
    id: service.id,
    name: service.name,
    ...(service.description === undefined ? {} : { description: service.description }),
    fields: [...service.fields, { autocomplete: "current-password", ...service.password, name: "password", type: "secret", required: true }],
    connect: async request => webdav.connect({
      ...request,
      values: { url: service.address(request.values), authentication: "password", username: request.values["username"] },
      secret: async name => (await request.secret(name))?.trim()
    })
  };
}

import type { StorageField, StoragePlugin, StorageText } from "@quirekit/storage";
import type { WebdavStorageOptions } from "../protocol/index.js";
import { webdavService } from "./create.js";

/**
 * Addresses of the cloud drives below, by plugin identifier. These services refuse requests from web pages,
 * so web applications pass this object to `targets` of `createStorageRelay`.
 */
export const webdavRelayTargets = {
  nutstore: { baseUrl: "https://dav.jianguoyun.com/dav/" },
  koofr: { baseUrl: "https://app.koofr.net/dav/Koofr/" }
} as const;

const appPassword: StorageText = { en: "App password", "zh-CN": "应用密码" };
const create: StorageText = { en: "Create one", "zh-CN": "去生成" };

/**
 * @param label - What the service calls the account name.
 * @returns Field for the account name.
 */
function account(label: StorageText): StorageField {
  return { name: "username", type: "text", required: true, autocomplete: "username", label };
}

/**
 * Nutstore (坚果云). Free accounts may send 600 requests in 30 minutes, paid ones 1500.
 *
 * @param options - Options of the WebDAV plugin.
 * @returns Storage plugin.
 */
export function nutstoreStorage(options: WebdavStorageOptions = {}): StoragePlugin {
  return webdavService({
    id: "nutstore",
    name: { en: "Nutstore", "zh-CN": "坚果云" },
    description: { en: "Files can only be saved inside a folder, not at the top level.", "zh-CN": "文件需要保存在文件夹里，不能直接放在最外层。" },
    fields: [account({ en: "Nutstore account", "zh-CN": "坚果云账号" })],
    password: {
      label: appPassword,
      help: {
        en: "Not your login password. In Nutstore, open Account info > Security, then add an app password.",
        "zh-CN": "不是登录密码。在坚果云“账户信息 → 安全选项 → 第三方应用管理”中添加应用密码。"
      },
      link: { label: create, url: "https://www.jianguoyun.com/#/safety" }
    },
    address: () => webdavRelayTargets.nutstore.baseUrl
  }, options);
}

/**
 * Koofr.
 *
 * @param options - Options of the WebDAV plugin.
 * @returns Storage plugin.
 */
export function koofrStorage(options: WebdavStorageOptions = {}): StoragePlugin {
  return webdavService({
    id: "koofr",
    name: "Koofr",
    fields: [account({ en: "Koofr email", "zh-CN": "Koofr 邮箱" })],
    password: {
      label: appPassword,
      help: {
        en: "Not your login password. Enter a name under App passwords and choose Generate.",
        "zh-CN": "不是登录密码。在 Koofr 的密码设置中填写名称并生成，密码只显示一次。"
      },
      link: { label: create, url: "https://app.koofr.net/app/admin/preferences/password" }
    },
    address: () => webdavRelayTargets.koofr.baseUrl
  }, options);
}

import type { StorageField, StoragePlugin, StorageText } from "@quirekit/storage";
import type { WebdavStorageOptions } from "../protocol/index.js";
import { webdavService } from "./create.js";

/**
 * Addresses of the cloud drives below, by plugin identifier. These services refuse requests from web pages,
 * so web applications pass this object to `targets` of `createStorageRelay`.
 */
export const webdavRelayTargets = {
  nutstore: { baseUrl: "https://dav.jianguoyun.com/dav/" },
  pan123: { baseUrl: "https://webdav.123pan.cn/webdav/" },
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
 * 123pan (123云盘). Mounting it by WebDAV requires a membership of the account.
 *
 * @param options - Options of the WebDAV plugin.
 * @returns Storage plugin.
 */
export function pan123Storage(options: WebdavStorageOptions = {}): StoragePlugin {
  return webdavService({
    id: "pan123",
    name: { en: "123pan", "zh-CN": "123云盘" },
    description: { en: "Requires a 123pan membership.", "zh-CN": "需要 123云盘会员。" },
    fields: [account({ en: "123pan account", "zh-CN": "123云盘账号" })],
    password: {
      label: appPassword,
      help: {
        en: "Not your login password. In 123pan, open Tools > Third-party mounting, then add an app; the password is shown once.",
        "zh-CN": "不是登录密码。在 123云盘“工具中心 → 第三方挂载”中添加应用，生成的密码只显示一次。"
      },
      link: { label: create, url: "https://yun.123pan.cn/thirdPartyMount" }
    },
    address: () => webdavRelayTargets.pan123.baseUrl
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

import { StorageError } from "@quirekit/storage";
import type { StorageField, StoragePlugin } from "@quirekit/storage";
import { webdavService } from "./create.js";
import type { HostedWebdavOptions } from "./types.js";

/**
 * Reads the address of a site the way people copy it, with or without `https://`.
 *
 * @param value - Entered or configured address.
 * @returns Parsed address.
 */
function parseSite(value: unknown): URL {
  const text = String(value ?? "").trim();
  // A port usually means a server in the local network, which rarely has a certificate.
  const scheme = /^[a-z][a-z\d+.-]*:\/\//iu.test(text) ? "" : /:\d+(?:\/|$)/u.test(text) ? "http://" : "https://";
  try {
    return new URL(`${scheme}${text}`);
  } catch (cause) {
    throw new StorageError("invalid-config", "The server address is not a valid URL.", { cause });
  }
}

/**
 * @param server - Fixed server, if the host offers only one.
 * @param placeholder - Example address.
 * @returns Fields for the address, when needed, and the account name.
 */
function siteFields(server: string | undefined, placeholder: string): readonly StorageField[] {
  return [
    ...(server === undefined ? [{
      name: "server", type: "text", required: true, placeholder, label: { en: "Website address", "zh-CN": "网站地址" },
      help: { en: "The address you open in the browser.", "zh-CN": "平时在浏览器里打开的地址。" }
    } as const] : []),
    { name: "username", type: "text", required: true, autocomplete: "username", label: { en: "User name", "zh-CN": "用户名" } }
  ];
}

/**
 * Nextcloud. Its default settings refuse requests from other websites, so web applications need a relay.
 *
 * @param options - Fixed server and options of the WebDAV plugin.
 * @returns Storage plugin.
 */
export function nextcloudStorage(options: HostedWebdavOptions = {}): StoragePlugin {
  return webdavService({
    id: "nextcloud",
    name: "Nextcloud",
    fields: siteFields(options.server, "https://cloud.example.com"),
    password: {
      label: { en: "App password", "zh-CN": "应用密码" },
      help: { en: "Create one in Nextcloud under Settings > Security.", "zh-CN": "在 Nextcloud 的“设置 → 安全”中创建。" }
    },
    address: values => {
      const site = parseSite(options.server ?? values["server"]);
      if (site.pathname.includes("/remote.php/")) return site.href;
      // Pages of the web interface follow the folder Nextcloud is installed in.
      const folder = site.pathname.replace(/\/(?:index\.php|apps|login|settings)(?:\/.*)?$/u, "").replace(/\/+$/u, "");
      return `${site.origin}${folder}/remote.php/webdav/`;
    }
  }, options);
}

/**
 * OpenList and AList, which show many cloud drives as one. Their default settings accept web pages directly.
 *
 * @param options - Fixed server and options of the WebDAV plugin.
 * @returns Storage plugin.
 */
export function openListStorage(options: HostedWebdavOptions = {}): StoragePlugin {
  return webdavService({
    id: "openlist",
    name: "OpenList / AList",
    description: {
      en: "Reaches the cloud drives mounted in your own OpenList. The account needs the WebDAV permissions.",
      "zh-CN": "访问你在 OpenList 中挂载的网盘。账号需要开启 WebDAV 读取和管理权限。"
    },
    fields: siteFields(options.server, "http://192.168.1.2:5244"),
    password: { label: { en: "Password", "zh-CN": "密码" } },
    address: values => {
      const site = parseSite(options.server ?? values["server"]);
      return /\/dav(?:\/|$)/u.test(site.pathname) ? site.href : `${site.origin}/dav/`;
    }
  }, options);
}

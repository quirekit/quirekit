import type { StorageField } from "@quirekit/storage";

/** Settings of a WebDAV connection. */
export const webdavFields: readonly StorageField[] = [
  {
    name: "url", type: "url", required: true, placeholder: "https://example.com/dav/",
    label: { en: "Server address", "zh-CN": "服务器地址" },
    help: {
      en: "The folder to open. The server must allow requests from this web page.",
      "zh-CN": "要打开的文件夹地址。服务器需要允许当前网页访问。"
    }
  },
  {
    name: "authentication", type: "select", defaultValue: "password",
    label: { en: "Sign-in method", "zh-CN": "登录方式" },
    options: [
      { value: "password", label: { en: "User name and password", "zh-CN": "用户名和密码" } },
      { value: "token", label: { en: "Access token", "zh-CN": "访问令牌" } },
      { value: "none", label: { en: "No sign-in", "zh-CN": "无需登录" } }
    ]
  },
  {
    name: "username", type: "text", required: true, autocomplete: "username", label: { en: "User name", "zh-CN": "用户名" },
    visibleWhen: { field: "authentication", equals: "password" }
  },
  {
    name: "password", type: "secret", required: true, autocomplete: "current-password", label: { en: "Password", "zh-CN": "密码" },
    help: { en: "Use an app password if your service offers one.", "zh-CN": "如果服务提供应用专用密码，请使用它。" },
    visibleWhen: { field: "authentication", equals: "password" }
  },
  {
    name: "token", type: "secret", required: true, label: { en: "Access token", "zh-CN": "访问令牌" },
    visibleWhen: { field: "authentication", equals: "token" }
  }
];

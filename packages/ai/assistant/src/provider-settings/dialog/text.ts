const messages = {
  connectTitle: ["使用 QuireKit Connect 配对标签页", "Pair tabs with QuireKit Connect"],
  connectServer: ["登录 Open WebUI，打开扩展，点击「选择当前页为 Open WebUI」。", "Sign in to Open WebUI, open the extension and select that tab as the server."],
  connectTab: ["回到此页，打开扩展，点击「授权当前 Classic 页面」。", "Return here, open the extension and authorize this Classic tab."],
  connectKeep: ["请保持两个标签页打开。这里无需填写密码或 API 密钥。", "Keep both tabs open. No password or API key is required here."],
  connectWarning: ["HTTP 会明文传输会话和文档内容。请仅在公司允许的可信内网使用。", "HTTP sends sessions and documents in clear text. Only use it on an approved network."],
  keyWarning: ["API 密钥仅支持 HTTPS。内网 HTTP 服务请使用浏览器扩展。", "API keys require HTTPS. For private HTTP servers use the extension."],
  connectTabMode: ["浏览器扩展", "Browser extension"],
  connectAuth: ["连接方式", "Authentication"],
  noModels: ["当前账号没有可用模型。", "No models available for this account."],
  provider: ["服务商", "Provider"],
  custom: ["自定义接口", "Custom API"],
  host: ["Host 服务", "Host"],
  connection: ["接入方式", "Connection type"],
  addProvider: ["添加模型提供商", "Add model provider"],
  directHint: ["登录账号或填入 API 密钥，即可使用对应服务商的模型。", "Sign in or enter an API key to use a provider’s models."],
  offlineHint: ["Host 服务无法连接。请启动 Host，或在下面的服务商中填入密钥直接连接。", "Can’t reach the Host. Start it or enter a provider’s API key below to connect directly."],
  hostHint: ["当前通过 Host 服务连接，下面的服务商暂不使用。", "Connected through the Host. The providers below are inactive."],
  offline: ["无法连接", "Unreachable"],
  checking: ["检查中", "Checking"],
  removeHost: ["之后改用下面的服务商直接连接。", "You’ll connect directly through the providers below."],
  signInAvailable: ["可登录", "Sign-in available"],
  saveFailed: ["保存失败，请重试。", "Couldn’t save settings. Try again."],
  unused: ["未使用", "Inactive"],
  failed: ["连接失败", "Connection failed"],
  connected: ["已连接", "Connected"],
  noKey: ["未填密钥", "No API key"],
  edit: ["编辑", "Edit"],
  remove: ["删除", "Delete"],
  cancel: ["取消", "Cancel"],
  save: ["保存", "Save"],
  connect: ["连接", "Connect"],
  serviceUrl: ["服务地址", "Host URL"],
  hostUrlInvalid: ["服务地址需要以 http:// 或 https:// 开头。", "The Host URL must start with http:// or https://."],
  hostHelp: ["连接你部署的 QuireKit AI 服务。密钥由服务端保管，浏览器里不存密钥；连接后，服务端开放的模型会出现在模型菜单里。", "Connect to your QuireKit AI Host. Keys stay on the server. Its models will appear in the model menu."],
  advanced: ["自定义设置", "Advanced"],
  compatible: ["OpenAI 兼容", "OpenAI compatible"],
  bearer: ["Authorization 请求头", "Authorization header"],
  xApiKey: ["x-api-key 请求头", "x-api-key header"],
  apiKeyHeader: ["api-key 请求头", "api-key header"],
  missingName: ["请填写服务名称。", "Enter a service name."],
  apiUrlInvalid: ["接口地址需要以 http:// 或 https:// 开头。", "The API URL must start with http:// or https://."],
  missingModel: ["至少选择一个模型：点“获取可用模型”后勾选，或手动填写模型 ID。", "Choose at least one model. Load available models or enter a model ID."],
  serviceName: ["服务名称", "Service name"],
  example: ["例如：公司网关", "E.g. company gateway"],
  apiUrl: ["接口地址", "API URL"],
  apiType: ["接口类型", "API type"],
  authentication: ["密钥放在", "Key location"],
  apiKey: ["API 密钥", "API key"],
  keyHelp: ["保留掩码表示沿用已存密钥，清空表示不使用密钥。", "Leave the masked key unchanged to keep it, or clear it to connect without a key."],
  signInHint: ["登录后自动填入密钥，也可以直接填写", "Sign in to fill in the key automatically or enter it yourself."],
  models: ["模型", "Models"],
  modelsHint: ["勾选的模型会出现在模型菜单里", "Selected models appear in the model menu."],
  fetch: ["获取可用模型", "Load available models"],
  filter: ["筛选模型", "Filter models"],
  manual: ["手动填写要使用的模型 ID。", "Enter a model ID."],
  empty: ["点“获取可用模型”列出这个服务商的模型，或手动填写模型 ID。", "Load available models from this provider or enter a model ID."],
  modelId: ["模型 ID", "Model ID"],
  enterId: ["手动添加模型 ID", "Enter model ID manually"],
  addModel: ["添加模型", "Add model"],
  context: ["上下文", "Context"],
  deleteTitle: ["删除 {value}？", "Delete {value}?"],
  removal: ["会移除它的 {value} 个模型和密钥。", "This removes the API key and all models ({value})."],
  signIn: ["用 {value} 账号登录", "Sign in with {value}"],
  signInError: ["{value} 登录失败，请重试。", "Couldn’t sign in to {value}. Try again."],
  getKey: ["没有密钥？去 {value} 创建", "Create an API key at {value}"],
  found: ["已连接，找到 {value} 个模型", "Connected. Models found: {value}"],
  count: ["共 {value} 个模型", "{value} models"]
} as const;

/** @param locale - Display language. @returns Text lookup for the active settings form. */
export function quireAiProviderText(locale: string) {
  /**
   * @param key - Message to display.
   * @param value - Provider name or count to insert as plain text.
   * @returns Formatted label in the active language.
   */
  return function text(key: keyof typeof messages, value?: string | number): string {
    const template = messages[key][locale.startsWith("en") ? 1 : 0];
    return value === undefined ? template : template.replace("{value}", () => String(value));
  };
}

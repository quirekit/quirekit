import type { QuireAiProviderPlugin } from "../types";
import { quireAiProviderLogos } from "./logos";

/**
 * Providers offered in AI settings by default. Each fills in the address, protocol and authentication and links to where
 * people create a key. Providers that rename models often leave the model empty: it is picked from the provider's list
 * after the key is tested.
 */
export const quireAiBuiltinProviders: readonly QuireAiProviderPlugin[] = Object.freeze([
  Object.freeze({
    id: "deepseek", logo: quireAiProviderLogos.deepseek, label: "DeepSeek", providerLabel: "DeepSeek", protocol: "openai-completions", baseUrl: "https://api.deepseek.com",
    authScheme: "bearer", model: "deepseek-flash", contextWindowTokens: 1_000_000, thinkingLevel: "high", keyUrl: "https://platform.deepseek.com/api_keys"
  }),
  Object.freeze({
    id: "qwen", logo: quireAiProviderLogos.qwen, label: "通义千问", englishLabel: "Qwen", providerLabel: "Qwen", protocol: "openai-completions", baseUrl: "https://maas.qianwenaiapi.com/compatible-mode/v1",
    authScheme: "bearer", model: "qwen3.7-plus", contextWindowTokens: 1_000_000, thinkingLevel: "off", keyUrl: "https://platform.qianwenai.com/home/api-keys"
  }),
  Object.freeze({
    id: "bailian", logo: quireAiProviderLogos.qwen, label: "阿里云百炼", englishLabel: "Alibaba Cloud Model Studio", providerLabel: "阿里云百炼", protocol: "openai-completions", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    authScheme: "bearer", model: "qwen3.7-plus", contextWindowTokens: 1_000_000, thinkingLevel: "off", keyUrl: "https://bailian.console.aliyun.com/"
  }),
  Object.freeze({
    id: "kimi", logo: quireAiProviderLogos.kimi, label: "Kimi", providerLabel: "Kimi", protocol: "openai-completions", baseUrl: "https://api.moonshot.cn/v1",
    authScheme: "bearer", model: "", contextWindowTokens: 128_000, thinkingLevel: "off", keyUrl: "https://platform.moonshot.cn/console/api-keys"
  }),
  Object.freeze({
    id: "glm", logo: quireAiProviderLogos.glm, label: "智谱 GLM", englishLabel: "Zhipu GLM", providerLabel: "智谱 GLM", protocol: "openai-completions", baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    authScheme: "bearer", model: "", contextWindowTokens: 128_000, thinkingLevel: "off", keyUrl: "https://bigmodel.cn/usercenter/proj-mgmt/apikeys"
  }),
  Object.freeze({
    id: "siliconflow", logo: quireAiProviderLogos.siliconflow, label: "硅基流动", englishLabel: "SiliconFlow", providerLabel: "硅基流动", protocol: "openai-completions", baseUrl: "https://api.siliconflow.cn/v1",
    authScheme: "bearer", model: "", contextWindowTokens: 128_000, thinkingLevel: "off", keyUrl: "https://cloud.siliconflow.cn/account/ak"
  }),
  Object.freeze({
    // The console keeps keys under "API Key 管理" at the bottom left; it has no stable deep link.
    id: "ark", logo: quireAiProviderLogos.ark, label: "火山方舟（豆包）", englishLabel: "Volcengine Ark (Doubao)", providerLabel: "火山方舟", protocol: "openai-completions", baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    authScheme: "bearer", model: "", contextWindowTokens: 128_000, thinkingLevel: "off", keyUrl: "https://console.volcengine.com/ark"
  }),
  Object.freeze({
    id: "mimo", logo: quireAiProviderLogos.mimo, label: "小米 MiMo", englishLabel: "Xiaomi MiMo", providerLabel: "MiMo", protocol: "openai-responses", baseUrl: "https://api.xiaomimimo.com/v1",
    authScheme: "api-key", model: "mimo-v2.5-pro", contextWindowTokens: 1_000_000, thinkingLevel: "high", keyUrl: "https://platform.xiaomimimo.com/"
  }),
  Object.freeze({
    id: "openai", logo: quireAiProviderLogos.openai, label: "OpenAI", providerLabel: "OpenAI", protocol: "openai-responses", baseUrl: "https://api.openai.com/v1",
    authScheme: "bearer", model: "gpt-5.4", contextWindowTokens: 400_000, thinkingLevel: "high", keyUrl: "https://platform.openai.com/api-keys"
  }),
  Object.freeze({
    id: "anthropic", logo: quireAiProviderLogos.anthropic, label: "Anthropic", providerLabel: "Anthropic", protocol: "anthropic-messages", baseUrl: "https://api.anthropic.com",
    authScheme: "x-api-key", model: "claude-opus-4-6", contextWindowTokens: 200_000, thinkingLevel: "high", keyUrl: "https://console.anthropic.com/settings/keys"
  }),
  Object.freeze({
    id: "open-webui", label: "Open WebUI", providerLabel: "Open WebUI", protocol: "openai-completions", baseUrl: "",
    authScheme: "bearer", model: "", contextWindowTokens: 32_768, thinkingLevel: "off", keyUrl: "https://docs.openwebui.com/reference/api/"
  })
] satisfies QuireAiProviderPlugin[]);

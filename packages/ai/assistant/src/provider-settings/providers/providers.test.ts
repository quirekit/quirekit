import { describe, expect, it } from "vitest";
import { quireAiBuiltinProviders } from "./builtin";
import { findQuireAiProviderForProfile } from "./match";
import { quireAiOpenRouterProvider } from "./openrouter";

describe("provider plugins", () => {
  it("offers the domestic providers by default, each with a page to create a key", () => {
    expect(quireAiBuiltinProviders.map(provider => provider.id)).toEqual(["deepseek", "qwen", "bailian", "kimi", "glm", "siliconflow", "ark", "mimo", "openai", "anthropic", "open-webui"]);
    expect(quireAiBuiltinProviders.every(provider => provider.keyUrl?.startsWith("https://"))).toBe(true);
    expect(quireAiBuiltinProviders.some(provider => provider.signIn)).toBe(false);
  });

  it("finds the plugin of a configured model by its address, ignoring a trailing slash and case", () => {
    expect(findQuireAiProviderForProfile(quireAiBuiltinProviders, { baseUrl: "https://API.moonshot.cn/v1/" })?.id).toBe("kimi");
    expect(findQuireAiProviderForProfile(quireAiBuiltinProviders, { baseUrl: "https://my-gateway.example/v1" })).toBeUndefined();
  });

  it("adds OpenRouter as a plugin with a sign-in when a host asks for it", () => {
    const openRouter = quireAiOpenRouterProvider();
    expect(openRouter).toMatchObject({ id: "openrouter", baseUrl: "https://openrouter.ai/api/v1", model: "openrouter/auto" });
    expect(typeof openRouter.signIn).toBe("function");
  });
});

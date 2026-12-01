import { describe, expect, it } from "vitest";
import { createQuireAiDashScopeImages, dashScopeImageSize } from "./dashscope";
import { quireAiImageGenerator } from "./select";

const profile = (baseUrl: string, apiKey: string) => ({
  id: baseUrl, protocol: "openai-completions" as const, baseUrl, authScheme: "bearer" as const, apiKey, model: "m", providerLabel: "p",
  maxOutputTokens: 1, contextWindowTokens: 1, contextBudgetPercent: 70, thinkingLevel: "off" as const
});

describe("Model Studio pictures", () => {
  it("keeps sizes within what Qwen-Image accepts", () => {
    expect(dashScopeImageSize({ width: 1600, height: 900 })).toBe("1600*896");
    expect(dashScopeImageSize({ width: 4000, height: 4000 })).toBe("2048*2048");
    expect(dashScopeImageSize({ width: 100, height: 100 })).toBe("512*512");
    const [w, h] = dashScopeImageSize({ width: 1600, height: 100 }).split("*").map(Number);
    expect(w! / h!).toBeLessThanOrEqual(4.1);
  });

  it("asks for one picture without rewriting the prompt, and downloads it", async () => {
    const calls: { url: string; body?: unknown }[] = [];
    const fetch = (async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (url.endsWith("/generation")) return new Response(JSON.stringify({ output: { choices: [{ message: { content: [{ image: "https://oss.example/a.png" }] } }] } }));
      return new Response(new Uint8Array([1, 2, 3]));
    }) as typeof globalThis.fetch;
    const bytes = await createQuireAiDashScopeImages({ apiKey: "k", fetch }).generate({ prompt: "一只小乌鸦", width: 1600, height: 900 });
    expect([...bytes]).toEqual([1, 2, 3]);
    expect(calls[0]!.url).toBe("https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation");
    expect(calls[0]!.body).toMatchObject({ model: "qwen-image-2.0", input: { messages: [{ content: [{ text: "一只小乌鸦" }] }] }, parameters: { n: 1, prompt_extend: false, watermark: false } });
    expect(calls[1]!.url).toBe("https://oss.example/a.png");
  });

  it("reports the provider's error instead of placing nothing", async () => {
    const fetch = (async () => new Response(JSON.stringify({ code: "InvalidApiKey", message: "Invalid API-key provided." }), { status: 401 })) as unknown as typeof globalThis.fetch;
    await expect(createQuireAiDashScopeImages({ apiKey: "k", fetch }).generate({ prompt: "x", width: 10, height: 10 })).rejects.toThrow(/InvalidApiKey/u);
  });

  it("finds a generator only in a Model Studio profile that has a key", () => {
    const catalog = (profiles: ReturnType<typeof profile>[]) => ({ mode: "browser" as const, catalog: { defaultProfileId: "", profiles } });
    expect(quireAiImageGenerator(catalog([profile("https://api.deepseek.com/", "k")]))).toBeUndefined();
    expect(quireAiImageGenerator(catalog([profile("https://dashscope.aliyuncs.com/compatible-mode/v1", "")]))).toBeUndefined();
    expect(quireAiImageGenerator(catalog([profile("https://api.deepseek.com/", "k"), profile("https://dashscope.aliyuncs.com/compatible-mode/v1", "k")]))?.label).toMatch(/通义千问/u);
    expect(quireAiImageGenerator({ mode: "host", hostUrl: "https://h" })).toBeUndefined();
    expect(quireAiImageGenerator(catalog([profile("https://maas.qianwenaiapi.com/compatible-mode/v1", "k")]))).toBeDefined();
  });
});

import { describe, expect, it, vi } from "vitest";
import type { QuireAiBrowserModelDraft } from "../types";
import { fetchQuireAiProviderModels, QuireAiProviderModelsError } from "./fetch";
import { groupQuireAiProfiles, profileForProviderModel } from "./groups";

/** @param overrides - Fields to change. @returns A model configuration. */
const profile = (overrides: Partial<QuireAiBrowserModelDraft> = {}): QuireAiBrowserModelDraft => ({
  id: "p1", protocol: "openai-completions", baseUrl: "https://api.deepseek.com/", authScheme: "bearer", apiKey: "sk-1", model: "deepseek-flash",
  providerLabel: "DeepSeek", maxOutputTokens: 32_000, contextWindowTokens: 1_000_000, contextBudgetPercent: 70, thinkingLevel: "high", ...overrides
});
/** @param body - JSON body. @param status - HTTP status. @returns A fetch answering with it. */
const answer = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

describe("provider groups", () => {
  it("puts models reached the same way on one card and copies that connection to an added model", () => {
    const groups = groupQuireAiProfiles([profile(), profile({ id: "p2", baseUrl: "https://dashscope.aliyuncs.com/v1", providerLabel: "Qwen" }),
      profile({ id: "p3", baseUrl: "https://api.deepseek.com", model: "deepseek-pro" })]);
    expect(groups.map(group => [group.label, group.profiles.map(item => item.id)])).toEqual([["DeepSeek", ["p1", "p3"]], ["Qwen", ["p2"]]]);
    expect(profileForProviderModel(profile(), { id: "deepseek-pro", contextWindowTokens: 128_000 }, "p4"))
      .toMatchObject({ id: "p4", model: "deepseek-pro", contextWindowTokens: 128_000, apiKey: "sk-1", thinkingLevel: "high" });
  });
});

describe("provider model lists", () => {
  it("reads an OpenAI-compatible list with the key in the configured header", async () => {
    const fetch = answer({ data: [{ id: "b-model", context_length: 64_000 }, { id: "a-model" }] });
    expect(await fetchQuireAiProviderModels(profile(), fetch)).toEqual([{ id: "a-model" }, { id: "b-model", contextWindowTokens: 64_000 }]);
    expect(fetch).toHaveBeenCalledWith("https://api.deepseek.com/models", expect.objectContaining({ headers: { authorization: "Bearer sk-1" } }));
  });

  it("reads Anthropic's list with the browser access headers", async () => {
    const fetch = answer({ data: [{ id: "claude-opus", display_name: "Claude Opus" }] });
    const models = await fetchQuireAiProviderModels(profile({ protocol: "anthropic-messages", baseUrl: "https://api.anthropic.com", authScheme: "x-api-key" }), fetch);
    expect(models).toEqual([{ id: "claude-opus", label: "Claude Opus" }]);
    expect(fetch).toHaveBeenCalledWith("https://api.anthropic.com/v1/models?limit=1000", expect.objectContaining({
      headers: { "x-api-key": "sk-1", "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" } }));
  });

  it("keeps the image input a provider reports and gives it to an added model", async () => {
    const fetch = answer({ data: [{ id: "vl", architecture: { input_modalities: ["text", "image"] } }, { id: "txt", architecture: { input_modalities: ["text"] } }] });
    const models = await fetchQuireAiProviderModels(profile(), fetch);
    expect(models).toEqual([{ id: "txt", vision: false }, { id: "vl", vision: true }]);
    expect(profileForProviderModel(profile({ vision: false }), models[1]!, "p5")).toMatchObject({ model: "vl", vision: true });
    expect(profileForProviderModel(profile({ vision: true }), { id: "plain" }, "p6")).not.toHaveProperty("vision");
  });

  it("says what to fix when the request fails", async () => {
    await expect(fetchQuireAiProviderModels(profile(), answer({}, 401))).rejects.toThrow(/API Key 无效/);
    await expect(fetchQuireAiProviderModels(profile(), answer({}, 404))).rejects.toThrow(/404/);
    await expect(fetchQuireAiProviderModels(profile(), vi.fn(async () => { throw new TypeError("Failed to fetch"); }))).rejects.toBeInstanceOf(QuireAiProviderModelsError);
    await expect(fetchQuireAiProviderModels(profile(), answer({ ok: true }))).rejects.toThrow(/不是模型列表/);
  });
});

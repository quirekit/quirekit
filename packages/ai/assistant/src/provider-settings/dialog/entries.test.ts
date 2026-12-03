import { describe, expect, it } from "vitest";
import { quireAiBuiltinProviders } from "../providers";
import type { QuireAiProviderSettingsDraft } from "../types";
import { validateQuireAiProviderSettings } from "../validate";
import { applyProviderEdit, connectQuireAiHost, customEdit, disconnectQuireAiHost, editOfEntry, editOfPlugin, quireAiProviderEntries, removeProviderEntry } from "./entries";

const deepseek = quireAiBuiltinProviders.find(plugin => plugin.id === "deepseek")!;
const kimi = quireAiBuiltinProviders.find(plugin => plugin.id === "kimi")!;
const empty: QuireAiProviderSettingsDraft = { mode: "local", profiles: [], defaultProfileId: "", hostUrl: "" };

describe("provider entries", () => {
  it("adds a provider with its starting model and makes it the default", () => {
    const next = applyProviderEdit(empty, undefined, { ...editOfPlugin(deepseek), apiKey: "sk-a" }, deepseek);
    expect(next.mode).toBe("browser");
    expect(next.profiles.map(profile => profile.model)).toEqual([deepseek.model]);
    expect(next.defaultProfileId).toBe(next.profiles[0]!.id);
    expect(() => validateQuireAiProviderSettings(next)).not.toThrow();
    const [entry] = quireAiProviderEntries(next.profiles, quireAiBuiltinProviders);
    expect(entry).toMatchObject({ label: "DeepSeek", plugin: deepseek });
  });

  it("changes the key of every model of a provider and keeps the ids of models it already had", () => {
    let draft = applyProviderEdit(empty, undefined, { ...editOfPlugin(deepseek), apiKey: "sk-a", models: [{ id: "a" }, { id: "b" }] }, deepseek);
    draft = applyProviderEdit(draft, undefined, { ...editOfPlugin(kimi), apiKey: "sk-k", models: [{ id: "kimi-k3", contextWindowTokens: 16_384 }] }, kimi);
    const [first] = quireAiProviderEntries(draft.profiles, quireAiBuiltinProviders);
    const ids = first!.profiles.map(profile => profile.id);
    const next = applyProviderEdit(draft, first, { ...editOfEntry(first!), apiKey: "sk-b", models: [{ id: "b" }, { id: "c" }] }, deepseek);
    expect(next.profiles.map(profile => [profile.model, profile.apiKey])).toEqual([["b", "sk-b"], ["c", "sk-b"], ["kimi-k3", "sk-k"]]);
    expect(next.profiles[0]!.id).toBe(ids[1]);
    expect(next.defaultProfileId).toBe(next.profiles[0]!.id);
    // A small context window gets an output budget that leaves room.
    expect(next.profiles[2]!.maxOutputTokens).toBeLessThan(16_384);
    expect(() => validateQuireAiProviderSettings(next)).not.toThrow();
  });

  it("disconnects when the last provider is removed and keeps Host mode while connected through it", () => {
    const draft = applyProviderEdit(empty, undefined, { ...editOfPlugin(deepseek), apiKey: "sk-a" }, deepseek);
    const [entry] = quireAiProviderEntries(draft.profiles, quireAiBuiltinProviders);
    expect(removeProviderEntry(draft, entry!)).toMatchObject({ mode: "local", profiles: [], defaultProfileId: "" });
    const hosted = connectQuireAiHost(draft, " https://ai.example.test ");
    expect(hosted).toMatchObject({ mode: "host", hostUrl: "https://ai.example.test" });
    expect(removeProviderEntry(hosted, entry!).mode).toBe("host");
    expect(disconnectQuireAiHost(hosted).mode).toBe("browser");
    expect(disconnectQuireAiHost({ ...hosted, profiles: [] }).mode).toBe("local");
  });

  it("leaves the Host when a provider is saved with a key, and keeps it for a provider saved without one", () => {
    const hosted = connectQuireAiHost(empty, "http://127.0.0.1:4789");
    const edit = { ...customEdit(), label: "DeepSeek", baseUrl: "https://api.deepseek.com", models: [{ id: "deepseek-chat" }] };
    expect(applyProviderEdit(hosted, undefined, { ...edit, apiKey: "" }).mode).toBe("host");
    const direct = applyProviderEdit(hosted, undefined, { ...edit, apiKey: " sk-test " });
    expect(direct).toMatchObject({ mode: "browser", hostUrl: "http://127.0.0.1:4789", defaultProfileId: direct.profiles[0]!.id });
  });
});

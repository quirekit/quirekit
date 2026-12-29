// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { createQuireAiProfileFromPreset, quireAiProviderPresets } from "../provider-settings/presets";
import { saveQuireAiProviderSettings } from "../provider-settings/storage";
import { createQuireAiModelSelectionStore } from "../stores/model-selection";
import { resolveQuireAiOcr } from "./provider";
import { quireAiOcrText } from "./text";

const local = {recognize: vi.fn()};
const scope = {pageCount: 4, page: 2};
afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

/** @param vision - Whether the secondary models may receive images. */
async function configure(vision = true) {
  const profiles = ["text", "first", "previous"].map(id => ({
    ...createQuireAiProfileFromPreset(quireAiProviderPresets[0]!, id),
    model: id, baseUrl: "https://vision.example.test/api", apiKey: "fixture-token", vision: id !== "text" && vision
  }));
  saveQuireAiProviderSettings({local:localStorage}, {mode:"browser", profiles, defaultProfileId:"text", hostUrl:""});
  await createQuireAiModelSelectionStore(localStorage).saveSelectedModelId("previous");
}

it("keeps recognition local when unconfigured or the catalog has no vision model", async () => {
  const show = vi.fn();
  const signal = new AbortController().signal;
  expect(await resolveQuireAiOcr(local, scope, signal, show)).toBe(local);
  await configure(false);
  expect(await resolveQuireAiOcr(local, scope, signal, show)).toBe(local);
  expect(show).not.toHaveBeenCalled();
});

it("only offers approved origins and resolves the selected provider without initiating recognition", async () => {
  await configure();
  const signal = new AbortController().signal;
  const fetch = vi.spyOn(window, "fetch");
  for (const id of ["", "first", null, "text"]) {
    const hide = vi.fn();
    const selected = await resolveQuireAiOcr(local, scope, signal, prompt => {
      expect(prompt.scope).toEqual(scope);
      expect(prompt.initial).toBe("previous");
      expect(prompt.choices.map(choice => choice.value)).toEqual(["first", "previous"]);
      expect(prompt.choices[0]!.origin).toBe("https://vision.example.test");
      expect(JSON.stringify(prompt)).not.toMatch(/fixture-token|\/api/u);
      queueMicrotask(() => prompt.choose(id));
      return hide;
    });
    expect(hide).toHaveBeenCalledOnce();
    if (id === "") expect(selected).toBe(local);
    else if (id === "first") { expect(selected?.recognize).toBeTypeOf("function"); expect(selected).not.toBe(local); }
    else expect(selected).toBeNull();
  }
  expect(fetch).not.toHaveBeenCalled();
  expect(local.recognize).not.toHaveBeenCalled();
});

it("withdraws pending approval once and ignores a late choice when the document changes", async () => {
  await configure();
  const controller = new AbortController(), hide = vi.fn();
  await expect(resolveQuireAiOcr(local, scope, controller.signal, prompt => {
    queueMicrotask(() => { controller.abort(); prompt.choose("previous"); });
    return hide;
  })).rejects.toMatchObject({name:"AbortError"});
  expect(hide).toHaveBeenCalledOnce();
});

it("describes the exact page or the upper bound for a multipage action", () => {
  expect(quireAiOcrText(scope, "en").notice("https://example.test")).toContain("page 2 to https://example.test");
  expect(quireAiOcrText({pageCount:4}, "zh-CN").notice("https://example.test")).toContain("最多 4 页");
});

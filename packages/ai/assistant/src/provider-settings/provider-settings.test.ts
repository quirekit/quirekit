// @vitest-environment happy-dom
import { nextTick } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import { createQuireAiProviderSettings } from "./controller";
import { createQuireAiProfileFromPreset, quireAiProviderPresets } from "./presets";
import { loadQuireAiProviderSettings } from "./storage";

const cleanup: Array<() => void> = [];
afterEach(async () => {
  cleanup.splice(0).reverse().forEach(dispose => dispose());
  localStorage.clear();
  await nextTick();
  await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
});

/** @param text - Visible button text. @returns The button. */
const button = (text: string) => [...document.querySelectorAll("button")].find(item => item.textContent?.trim() === text);

/** @param label - Accessible label. @param value - Typed text. */
function fill(label: string, value: string): void {
  const owner = [...document.querySelectorAll("label")].find(item => item.textContent?.trim() === label);
  const input = document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)
    ?? (owner?.htmlFor ? document.getElementById(owner.htmlFor) as HTMLInputElement | null : null);
  input!.value = value;
  input!.dispatchEvent(new Event("input", { bubbles: true }));
}

it("adds a provider from its plugin, stores it at once and reconnects once on close", async () => {
  const reconnect = vi.fn();
  const settings = createQuireAiProviderSettings({ ownerDocument: document, storage: { local: localStorage }, defaultHostUrl: "", reconnect });
  cleanup.push(() => settings.destroy());
  settings.open();
  await expect.poll(() => button("添加模型提供商")).toBeTruthy();
  button("添加模型提供商")!.click();
  await expect.poll(() => button("保存")).toBeTruthy();
  fill("API 密钥", "sk-test");
  await nextTick();
  button("保存")!.click();
  await expect.poll(() => document.querySelectorAll("[data-ai-provider-row]").length).toBe(1);
  expect(document.querySelector("[data-ai-provider-row]")?.textContent).toContain("DeepSeek");
  const stored = loadQuireAiProviderSettings({ local: localStorage }, "");
  expect(stored.draft.mode).toBe("browser");
  expect(stored.draft.profiles[0]).toMatchObject({ providerLabel: "DeepSeek", apiKey: "sk-test" });
  expect(reconnect).not.toHaveBeenCalled();
  // The page keeps running: the handle already holds the saved models when it reconnects.
  expect(settings.connection).toMatchObject({ mode: "browser", catalog: { profiles: [{ providerLabel: "DeepSeek", apiKey: "sk-test" }] } });
  document.querySelector<HTMLButtonElement>('[aria-label="关闭"]')?.click();
  await expect.poll(() => reconnect.mock.calls.length).toBe(1);
});

it("asks for a model before saving a provider that has no starting one", async () => {
  const settings = createQuireAiProviderSettings({ ownerDocument: document, storage: { local: localStorage }, defaultHostUrl: "", reconnect: vi.fn(),
    providers: quireAiProviderPresets.filter(preset => preset.id === "kimi") });
  cleanup.push(() => settings.destroy());
  settings.open();
  await expect.poll(() => button("添加模型提供商")).toBeTruthy();
  button("添加模型提供商")!.click();
  await expect.poll(() => button("保存")).toBeTruthy();
  button("保存")!.click();
  await expect.poll(() => document.querySelector('[role="alert"]')?.textContent).toContain("至少选择一个模型");
  expect(loadQuireAiProviderSettings({ local: localStorage }, "").configured).toBe(false);
});

it("uses managed persistence without browser credentials and keeps a failed save editable", async () => {
  const local: Storage = { length: 0, key: vi.fn(), getItem: vi.fn(() => { throw new Error("no browser credentials"); }),
    setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() };
  const profile = { ...createQuireAiProfileFromPreset(quireAiProviderPresets[0]!, "team-model"), apiKey: "••••" };
  const save = vi.fn().mockRejectedValueOnce(new Error("团队设置保存失败")).mockResolvedValue(undefined);
  const reconnect = vi.fn();
  const settings = createQuireAiProviderSettings({ ownerDocument: document, storage: { local }, defaultHostUrl: "", reconnect,
    persistence: { initialDraft: { mode: "browser", profiles: [profile], defaultProfileId: profile.id, hostUrl: "" }, save, clear: vi.fn() } });
  cleanup.push(() => settings.destroy());
  settings.open();
  await expect.poll(() => document.body.textContent).toContain("团队 AI 模型");
  expect(button("Host 服务")).toBeUndefined();
  button("编辑")!.click();
  await expect.poll(() => button("保存")).toBeTruthy();
  expect(document.body.textContent).not.toContain("没有密钥");
  button("保存")!.click();
  await expect.poll(() => document.querySelector('[role="alert"]')?.textContent).toContain("团队设置保存失败");
  expect(button("保存")).toBeTruthy();
  button("保存")!.click();
  await expect.poll(() => save.mock.calls.length).toBe(2);
  await expect.poll(() => button("保存")).toBeUndefined();
  expect(local.getItem).not.toHaveBeenCalled();
  expect(local.setItem).not.toHaveBeenCalled();
});

it("words host-kept personal models as the person's own, not the team's", async () => {
  const profile = createQuireAiProfileFromPreset(quireAiProviderPresets[0]!, "own-model");
  const settings = createQuireAiProviderSettings({ ownerDocument: document, storage: { local: localStorage }, defaultHostUrl: "", reconnect: vi.fn(),
    persistence: { scope: "personal", initialDraft: { mode: "browser", profiles: [profile], defaultProfileId: profile.id, hostUrl: "" }, save: vi.fn(), clear: vi.fn() } });
  cleanup.push(() => settings.destroy());
  settings.open();
  await expect.poll(() => document.body.textContent).toContain("个人 AI 模型");
  expect(document.body.textContent).toContain("系统钥匙串");
  expect(document.body.textContent).not.toContain("团队");
});

it("shows the host's own sentence on where keys are kept", async () => {
  const profile = createQuireAiProfileFromPreset(quireAiProviderPresets[0]!, "own-model");
  const settings = createQuireAiProviderSettings({ ownerDocument: document, storage: { local: localStorage }, defaultHostUrl: "", reconnect: vi.fn(),
    persistence: { scope: "personal", description: "密钥加密保存在服务端", initialDraft: { mode: "browser", profiles: [profile], defaultProfileId: profile.id, hostUrl: "" }, save: vi.fn(), clear: vi.fn() } });
  cleanup.push(() => settings.destroy());
  settings.open();
  await expect.poll(() => document.body.textContent).toContain("密钥加密保存在服务端");
  expect(document.body.textContent).not.toContain("系统钥匙串");
});

it("offers extension pairing without collecting an enterprise password", async () => {
  const settings = createQuireAiProviderSettings({ ownerDocument: document, storage: { local: localStorage }, defaultHostUrl: "", reconnect: vi.fn(),
    providers: quireAiProviderPresets.filter(preset => preset.id === "open-webui") });
  cleanup.push(() => settings.destroy());
  settings.open();
  await expect.poll(() => button("添加模型提供商")).toBeTruthy();
  button("添加模型提供商")!.click();
  await expect.poll(() => button("获取可用模型")).toBeTruthy();
  expect(document.querySelector('input[type="password"]')).toBeNull();
  expect(button("保存")).toBeUndefined();
  fill("服务地址", "http://10.10.12.10");
  await nextTick();
  expect(document.body.textContent).toContain("明文");
  expect(document.body.textContent).not.toContain("手动填写");
  const modes = document.querySelectorAll<HTMLInputElement>('.qk-ai-provider-form input[type="radio"]');
  modes[1]!.click();
  await nextTick();
  expect(document.querySelector('input[type="password"]')).toBeTruthy();
  button("获取可用模型")!.click();
  await expect.poll(() => document.querySelector('[role="alert"]')?.textContent).toContain("HTTPS");
});

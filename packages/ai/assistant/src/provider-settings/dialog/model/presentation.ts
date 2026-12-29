import { loadQuireAiPiHostCatalog } from "@quirekit/ai-orchestrator-pi";
import { quireAiProviderKey } from "../../catalog";
import type { QuireAiProviderCheck, QuireAiProviderEdit, QuireAiProviderEntry } from "../types";
import type { quireAiProviderText } from "../text";

/** @param logo - Plugin image URL or SVG. @param label - Provider name. @returns Inert image source and fallback glyph. */
export function providerLogo(logo: string | undefined, label: string) {
  const source = logo?.trimStart().startsWith("<svg") ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(logo) : logo;
  return { source, initial: Array.from(label.trim())[0]?.toUpperCase() ?? "?" };
}

/** @param entry - Saved connection. @param locale - UI language. @returns Localized default name without changing custom labels. */
export function providerDisplayLabel(entry: QuireAiProviderEntry, locale: string) {
  const plugin = entry.plugin;
  return locale.startsWith("en") && plugin?.englishLabel && entry.label === plugin.providerLabel
    ? plugin.englishLabel : entry.label;
}

/** @param edit - Settings just saved. @returns The identity used for grouping the saved profiles. */
export function providerCheckKey(edit: QuireAiProviderEdit) {
  return quireAiProviderKey({ ...edit, baseUrl: edit.baseUrl.trim(), apiKey: edit.apiKey.trim() });
}

/**
 * @param entry - Saved provider.
 * @param viaHost - Direct connections are inactive when a host is selected.
 * @param check - Request made with these exact settings.
 * @param t - Local UI messages.
 * @returns The status dot and its text.
 */
export function providerRowStatus(entry: QuireAiProviderEntry, viaHost: boolean, check: QuireAiProviderCheck | undefined,
  t: ReturnType<typeof quireAiProviderText>) {
  if (viaHost) return { tone: "idle", text: t("unused") } as const;
  if (check?.status === "error") return { tone: "error", text: t("failed") } as const;
  if (check?.status === "connected") return { tone: "ok", text: t("connected") } as const;
  return entry.profiles[0]!.apiKey.trim() === "" ? { tone: "idle", text: t("noKey") } as const : { tone: "ok" } as const;
}

/**
 * @param hostUrl - Active host or undefined in direct mode.
 * @param notify - Updates the current settings surface only.
 * @param check - Optional host-owned model lookup.
 * @returns Invalidate the result on address changes, return to direct mode or unmount.
 */
export function watchProviderHost(hostUrl: string | undefined, notify: (status: "checking" | "ok" | "error") => void,
  check: (url: string) => Promise<unknown> = url => loadQuireAiPiHostCatalog({hostUrl: url})) {
  let active = true;
  if (hostUrl !== undefined) {
    notify("checking");
    void Promise.resolve().then(() => active && check(hostUrl)).then(
      () => { if (active) notify("ok"); }, () => { if (active) notify("error"); });
  }
  return () => { active = false; };
}

/** @param url - Host address as typed. @returns URL admissible in the provider form. */
export function validProviderHost(url: string) {
  return /^https?:\/\/[^\s/]+/i.test(url.trim());
}

/** @param t - Localized control labels. @returns Choices for both custom and built-in connections. */
export function providerConnectionOptions(t: ReturnType<typeof quireAiProviderText>) {
  return {
    protocols: [{ value: "openai-completions", label: t("compatible") }, { value: "openai-responses", label: "OpenAI Responses" },
      { value: "anthropic-messages", label: "Anthropic" }],
    auths: [{ value: "bearer", label: t("bearer") }, { value: "x-api-key", label: t("xApiKey") }, { value: "api-key", label: t("apiKeyHeader") }]
  };
}

/** @param en - English interface. @param managed - Host storage scope. @returns Dialog title. */
export function providerSettingsTitle(en: boolean, managed?: "team" | "personal") {
  if (managed === "team") return en ? "Team AI models" : "团队 AI 模型";
  if (managed === "personal") return en ? "Personal AI models" : "个人 AI 模型";
  return en ? "Model settings" : "模型设置";
}

/** @param en - English interface. @param managed - Host storage scope. @returns Host storage note. */
export function providerSettingsNote(en: boolean, managed?: "team" | "personal") {
  if (managed === "team") return en
    ? "Administrators configure models for the team. Keys are stored on the server."
    : "由管理员统一配置，成员无需设置。密钥保存在服务端。";
  if (managed === "personal") return en
    ? "Configure models for this device. Keys are stored in your system keychain."
    : "为本机配置模型，密钥保存在系统钥匙串。";
  return undefined;
}

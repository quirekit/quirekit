import { fetchQuireAiProviderModels } from "../catalog";
import { connectMarker } from "../providers/connect";
import { openWebUiApi } from "../providers/open-webui";
import { quireAiProviderText } from "./text";
import type { QuireAiProviderCheck, QuireAiProviderEdit } from "./types";

/**
 * @param edit - Draft to normalize before a model lookup or save.
 * @param web - The selected plugin speaks Open WebUI.
 * @param extension - A paired page holds the credentials.
 * @param locale - Active product language.
 * @returns Empty on success, otherwise a localized address warning.
 */
export function prepareProviderAddress(edit: QuireAiProviderEdit, web: boolean, extension: boolean, locale: string): string {
  if (!web) return "";
  const base = openWebUiApi(edit.baseUrl, extension);
  if (!base) return extension
    ? locale.startsWith("en") ? "Enter the paired server origin including http:// or https://." : "请填写扩展配对的服务根地址，包含 http:// 或 https://。"
    : locale.startsWith("en") ? "Enter a trusted HTTPS address." : "请填写可信的 HTTPS 地址。";
  if (extension) {
    edit.apiKey = connectMarker;
    edit.sessionOnly = true;
  }
  edit.baseUrl = base;
  return "";
}

/** @param edit - Prepared provider form. @param load - Model listing implementation. @returns Available models. */
export function loadProviderModels(edit: QuireAiProviderEdit, load = fetchQuireAiProviderModels) {
  return load({ id: "check", sessionOnly: edit.sessionOnly, protocol: edit.protocol, baseUrl: edit.baseUrl, authScheme: edit.authScheme,
    apiKey: edit.apiKey, model: "", providerLabel: edit.label, maxOutputTokens: 1_024, contextWindowTokens: 8_192, contextBudgetPercent: 70, thinkingLevel: "off" });
}

/**
 * @param edit - Normalized settings to save.
 * @param custom - A provider without a built-in label.
 * @param extension - Server models must have been listed through the paired page.
 * @param check - Last catalog lookup for the current address.
 * @param locale - Product language.
 * @returns Localized first validation error or an empty string.
 */
export function providerFormError(edit: QuireAiProviderEdit, custom: boolean, extension: boolean,
  check: QuireAiProviderCheck | undefined, locale: string): string {
  const text = quireAiProviderText(locale);
  if (extension && check?.status !== "connected") return locale.startsWith("en") ? "Load models through QuireKit Connect first." : "请先通过扩展获取模型。";
  if (custom && !edit.label.trim()) return text("missingName");
  if (!/^https?:\/\/[^\s/]+/i.test(edit.baseUrl.trim())) return text("apiUrlInvalid");
  return edit.models.length ? "" : text("missingModel");
}

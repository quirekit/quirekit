import type { QuireAiProviderModelInfo } from "../../catalog";
import type { QuireAiProviderCheck } from "../types";

/**
 * @param kept - Selected models in saved order.
 * @param check - Last completed catalog request for this provider.
 * @param filter - Search text from either renderer.
 * @returns Selected models first and the remaining choices without duplicating an id.
 */
export function providerModelCatalog(kept: readonly QuireAiProviderModelInfo[], check: QuireAiProviderCheck | undefined, filter: string) {
  const offered = check?.status === "connected" ? check.models : [];
  const searchable = offered.length > 8;
  const needle = searchable ? filter.trim().toLowerCase() : "";
  const items = new Map<string, QuireAiProviderModelInfo>();
  for (const model of [...kept, ...offered]) if (!items.has(model.id)) items.set(model.id, model);
  const shown = [...items.values()].filter(model =>
    !needle || model.id.toLowerCase().includes(needle) || model.label?.toLowerCase().includes(needle));
  return { searchable, shown };
}

/**
 * @param models - Committed selection within the draft.
 * @param model - Toggled or manually entered model.
 * @param checked - Requested selection.
 * @returns Changed list in selection order, or undefined when no update should be emitted.
 */
export function toggleProviderModel(models: readonly QuireAiProviderModelInfo[], model: QuireAiProviderModelInfo, checked: boolean) {
  if (!model.id.trim() || models.some(item => item.id === model.id) === checked) return;
  return checked ? [...models, model] : models.filter(item => item.id !== model.id);
}

/** @param tokens - Available context tokens. @param label - Localized prefix. @returns Short context description. */
export function providerModelContext(tokens: number | undefined, label: string) {
  if (!tokens) return "";
  return label + " " + (tokens >= 1_000_000 ? Number((tokens / 1_000_000).toFixed(1)) + "M" : Math.round(tokens / 1000) + "K");
}

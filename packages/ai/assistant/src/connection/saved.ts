import { resolveQuireAiModelConnection } from "./model";
import { resolveInitialConnection } from "../provider-settings/state";
import { loadQuireAiProviderSettings } from "../provider-settings/storage";
import { createQuireAiModelSelectionStore } from "../stores/model-selection";
import type { QuireAiModelPort } from "@quirekit/ai-runtime";

/** @param signal - Invoking action. @param defaultHostUrl - Application fallback.
 * @returns Configured connection and the local selection store without starting a chat. */
export async function savedConnection(signal: AbortSignal, defaultHostUrl: string) {
  signal.throwIfAborted();
  let storage: Storage | undefined;
  try {
    storage = window.localStorage;
  } catch {
    /* Private sessions can still use a configured Host. */
  }
  const saved = storage && loadQuireAiProviderSettings({ local: storage }, defaultHostUrl);
  const settings = saved && resolveInitialConnection(saved.configured, saved.draft, defaultHostUrl);
  const browserCatalog = settings?.mode === "browser" ? settings.catalog : undefined;
  const hostUrl = !settings ? defaultHostUrl : settings.mode === "host" ? settings.hostUrl : undefined;
  if (!browserCatalog && !hostUrl) return undefined;
  const models = await resolveQuireAiModelConnection({ browserCatalog, hostUrl, streamWorker: false });
  signal.throwIfAborted();
  return { storage, models, browserCatalog, hostUrl };
}

/** @param signal - Explicit one-shot action lifetime. @param defaultHostUrl - Application fallback.
 * @returns Only the configured active vision model. Never silently substitute a different provider. */
export async function resolveQuireAiVisionModel(
  signal: AbortSignal,
  defaultHostUrl = ""
): Promise<QuireAiModelPort | undefined> {
  const current = await savedConnection(signal, defaultHostUrl);
  if (!current) return;
  const { models, storage } = current;
  const preferred = storage && (await createQuireAiModelSelectionStore(storage).loadSelectedModelId());
  signal.throwIfAborted();
  const selected = preferred
    ? [models.primaryModel, ...(models.availableModels ?? [])].find((item) => item.id === preferred)
    : models.primaryModel;
  if (selected?.capabilities.vision) return models.resolveModelPort?.(selected.id);
}

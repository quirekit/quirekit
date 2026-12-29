import type { OcrProvider, OcrScope } from "@quirekit/ocr";
import { savedConnection } from "../connection/saved";
import { createQuireAiModelSelectionStore } from "../stores/model-selection";
import type { QuireAiOcrPresenter, QuireAiOcrPrompt } from "./types";

/** @param options - Origin and page details shown before sending any image.
 * @param present - Framework-specific confirmation UI. @param signal - Current document lifetime.
 * @returns A single decision, discarding outstanding choices on cancellation. */
async function confirm(options: Omit<QuireAiOcrPrompt, "choose">, present: QuireAiOcrPresenter, signal: AbortSignal) {
  let hide: (() => void) | undefined;
  let cancel: (() => void) | undefined;
  try {
    return await new Promise<string | null>(resolve => {
      cancel = () => resolve(null);
      signal.addEventListener("abort", cancel, { once: true });
      hide = present({ ...options, choose: resolve });
    });
  } finally {
    if (cancel) signal.removeEventListener("abort", cancel);
    hide?.();
  }
}

/**
 * Resolve current settings on demand without creating a chat session.
 * @param local - On-device recognizer for local or unconfigured workflows.
 * @param scope - User-selected page or document.
 * @param signal - Lifetime of the originating editor action.
 * @param present - Native controls with no access to credentials or document bytes.
 * @param defaultHostUrl - Optional application host used before the user configures models.
 * @returns One explicitly approved provider or null on dismissal.
 */
export async function resolveQuireAiOcr(local: OcrProvider, scope: OcrScope, signal: AbortSignal,
  present: QuireAiOcrPresenter, defaultHostUrl = ""): Promise<OcrProvider | null> {
  signal.throwIfAborted();
  const current = await savedConnection(signal, defaultHostUrl);
  if (!current) return local;
  const { storage, models, browserCatalog, hostUrl } = current;
  const choices = [models.primaryModel, ...models.availableModels ?? []].flatMap(model => {
    if (!model.capabilities.vision) return [];
    const url = browserCatalog?.profiles.find(profile => profile.id === model.id)?.baseUrl ?? hostUrl;
    if (!url) return [];
    return [{ value: model.id, label: model.provider + " · " + model.label, origin: new URL(url, location.href).origin }];
  });
  if (!choices.length || !models.resolveModelPort) return local;
  const previous = await (storage && createQuireAiModelSelectionStore(storage).loadSelectedModelId());
  const initial = choices.find(item => item.value === previous)?.value ?? choices[0]!.value;
  signal.throwIfAborted();
  const id = await confirm({choices, initial, scope}, present, signal);
  signal.throwIfAborted();
  if (id === "") return local;
  if (id === null || !choices.some(item => item.value === id)) return null;
  const { visionOcr } = await import("./vision");
  signal.throwIfAborted();
  return visionOcr(models.resolveModelPort(id));
}

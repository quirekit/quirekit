import { createApp } from "vue";
import type { OcrProvider, OcrScope } from "@quirekit/ocr";
import { resolveQuireAiOcr } from "./provider";
import Dialog from "./dialog.vue";

/**
 * @param local - Device-only recognizer used when no vision profile exists.
 * @param scope - User-selected pages for this invocation.
 * @param signal - Lifetime of the originating editor action.
 * @param locale - Interface language.
 * @param defaultHostUrl - Optional explicitly configured application host.
 * @returns One approved provider or null on dismissal.
 */
export function chooseQuireAiOcr(local: OcrProvider, scope: OcrScope, signal: AbortSignal,
  locale: string, defaultHostUrl = ""): Promise<OcrProvider | null> {
  return resolveQuireAiOcr(local, scope, signal, prompt => {
    const mount = document.createElement("div");
    const app = createApp(Dialog, { prompt, locale });
    document.body.append(mount);
    app.mount(mount);
    return () => { app.unmount(); mount.remove(); };
  }, defaultHostUrl);
}

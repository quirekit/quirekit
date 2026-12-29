import { useCallback, useEffect, useRef, useState } from "react";
import type { OcrProvider, OcrScope } from "@quirekit/ocr";
import { resolveQuireAiOcr, type QuireAiOcrPrompt } from "@quirekit/ai-assistant/headless";
import { AiOcrDialog } from "./dialog";

/** @param locale - Active user interface language.
 * @param defaultHostUrl - Optional application host for users without configured models.
 * @returns An editor-owned provider chooser and the dialog to render alongside the document. */
export function useQuireAiOcr(locale: string, defaultHostUrl = "") {
  const [prompt, show] = useState<QuireAiOcrPrompt>();
  const mounted = useRef(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current?.abort();
      active.current = null;
    };
  }, []);
  const chooseOcr = useCallback(async (local: OcrProvider, scope: OcrScope, signal: AbortSignal) => {
    signal.throwIfAborted();
    if (!mounted.current) return null;
    // An overlapping document request also invalidates an older catalog lookup in progress.
    active.current?.abort();
    const task = active.current = new AbortController();
    const cancel = () => task.abort(signal.reason);
    signal.addEventListener("abort", cancel, {once:true});
    try {
      return await resolveQuireAiOcr(local, scope, task.signal, request => {
        show(request);
        return () => { if (mounted.current) show(current => current === request ? undefined : current); };
      }, defaultHostUrl);
    } finally {
      signal.removeEventListener("abort", cancel);
      if (active.current === task) active.current = null;
    }
  }, [defaultHostUrl]);
  return {chooseOcr, ocrDialog: prompt && <AiOcrDialog prompt={prompt} locale={locale}/>};
}

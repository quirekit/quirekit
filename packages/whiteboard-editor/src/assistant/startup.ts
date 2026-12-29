import { createQuireAiImport, isQuireAiImportFailure } from "@quirekit/ai-assistant/lazy";

/** @param error - Startup rejection from the import, storage or chat host.
 * @returns Localized message key without exposing the module URL or provider details. */
export function whiteboardAssistantFailure(error: unknown) {
  if (error instanceof DOMException && error.name === "SecurityError") return "aiStorage";
  if (isQuireAiImportFailure(error)) return "aiDownload";
  return "aiUnavailable";
}

/** @param name - Static sibling entry stem.
 * @param load - Bundler-visible import, with no editor or provider side effects.
 * @param owner - Source module adjacent to the entry.
 * @returns An intent preload and a bounded recovery on actual use. */
export function whiteboardAssistantModule<T>(name: string, load: () => Promise<T>, owner: string) {
  const request = createQuireAiImport(name, load, owner, true);
  let started = false;
  return {
    /** Hover and focus share the request. Neither should open a conversation. */
    prepare(): void {
      if (started) return;
      started = true;
      void request().catch(() => undefined);
    },
    /** @returns The module after at most one immediate retry of an interrupted download. */
    async open(): Promise<T> {
      started = true;
      try {
        return await request();
      } catch (error) {
        if (!isQuireAiImportFailure(error)) throw error;
        return request();
      }
    }
  };
}

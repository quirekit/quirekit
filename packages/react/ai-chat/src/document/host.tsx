import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createQuireAiProviderHost, createQuireAiProviderState, type QuireAiProviderHostOptions, type QuireAiProviderSettingsHandle } from "@quirekit/ai-assistant/headless";
import type { AiChatLocale } from "@quirekit/ai-chat/session";
import { useMenuTaskReady } from "@quirekit/editor-ui-react";
import { ModelSettings } from "../settings/dialog";
import type { AiDocumentHostProps } from "./types";

/**
 * @param options - Model authority for all editors in this application scope.
 * @returns One cached provider connection and a native settings outlet per participating root.
 */
export function createAiDocumentProvider(options: QuireAiProviderHostOptions) {
  type Presentation = Parameters<QuireAiProviderSettingsHandle["open"]>[0] | true;
  const outlets = new Set<(presentation: Presentation) => void>();
  let provider: ReturnType<typeof createQuireAiProviderState> | undefined;
  const host = createQuireAiProviderHost(options, config => {
    const state = provider = createQuireAiProviderState(config);
    return {
      get connection() { return state.connection; },
      // A page may install the same plugin into multiple editors. Only one dialog should own the settings draft.
      open: presentation => outlets.values().next().value?.(presentation ?? true),
      destroy: () => { for (const show of outlets) show(undefined); }
    };
  });
  /** @param props - Interface language when the caller supplies no presentation. @returns The active dialog, if any. */
  function Settings({ locale }: { locale: AiChatLocale }) {
    const [open, show] = useState<Presentation>();
    const ready = useMenuTaskReady(open !== undefined);
    useLayoutEffect(() => {
      if (!provider) return;
      outlets.add(show);
      return () => { outlets.delete(show); };
    }, []);
    return ready && open && provider ? <ModelSettings state={provider} plugins={options.providers} locale={open === true ? locale : open.locale}
      theme={open === true ? undefined : open.theme}
      onClose={() => show(undefined)}/> : null;
  }
  return { host, Settings };
}

/**
 * @param props - Application storage and the native editor using these models.
 * @returns A settings surface shared by document conversations and scoped tasks.
 */
export function AiDocumentHost({ locale, children, ...options }: AiDocumentHostProps) {
  const { ownerDocument, storage, defaultHostUrl, providers, connection, reconnect, fetch, getHeaders, streamWorker } = options;
  const { host, Settings } = useMemo(() => createAiDocumentProvider(options),
    [ownerDocument, storage, defaultHostUrl, providers, connection, reconnect, fetch, getHeaders, streamWorker]);
  useEffect(() => () => host.destroy(), [host]);
  return <><Settings locale={locale}/>{children(host)}</>;
}

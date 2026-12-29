import type { CreateQuireAiProviderSettingsOptions, QuireAiProviderSettingsHandle } from "../provider-settings/types";
import { resolveQuireAiModelConnection } from "./model";
import type { QuireAiModelConnection, QuireAiProviderHostOptions } from "./types";

/**
 * @param options - Application-owned preferences, credentials and optional model gateway.
 * @param createSettings - Native host that presents the shared provider settings.
 * @returns One lazy connection for every conversation and task in this editor.
 */
export function createQuireAiProviderHost(
  options: QuireAiProviderHostOptions,
  createSettings: (config: CreateQuireAiProviderSettingsOptions) => QuireAiProviderSettingsHandle
) {
  const mounted = new Set<() => void>();
  let pending: Promise<QuireAiModelConnection> | undefined;
  const settings = options.connection ? undefined : createSettings({
    ownerDocument: options.ownerDocument, storage: { local: options.storage },
    defaultHostUrl: options.defaultHostUrl ?? "",
    ...(options.providers === undefined ? {} : { providers: options.providers }),
    reconnect() {
      pending = undefined;
      if (options.reconnect) options.reconnect();
      else for (const reconnect of mounted) reconnect();
    }
  });
  /** @returns The last saved connection, shared until the settings dialog closes. */
  function connection(): Promise<QuireAiModelConnection> {
    if (pending) return pending;
    const config = settings?.connection;
    const request = options.connection?.() ?? resolveQuireAiModelConnection({
      ...(config?.mode === "browser" && { browserCatalog: config.catalog }),
      ...(config?.mode === "host" && { hostUrl: config.hostUrl }),
      fetch: options.fetch, getHeaders: options.getHeaders, streamWorker: options.streamWorker
    });
    pending = request;
    // An old failure must not invalidate a connection opened after a settings change.
    void request.catch(() => { if (pending === request) pending = undefined; });
    return request;
  }
  return {
    connection, settings, mounted, storage: options.storage,
    configure: settings ? () => settings.open() : undefined,
    destroy() { mounted.clear(); settings?.destroy(); }
  };
}

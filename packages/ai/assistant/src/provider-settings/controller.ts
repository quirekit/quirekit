import type { AiChatLocale } from "@quirekit/ai-chat";
import { defaultTheme } from "@quirekit/ui";
import { createApp, shallowReactive } from "vue";
import QuireAiProviderSettings from "./dialog/settings-dialog.vue";
import { loadQuireAiProviderSettings, saveQuireAiProviderSettings } from "./storage";
import type {
  CreateQuireAiProviderSettingsOptions,
  QuireAiProviderSettingsDraft,
  QuireAiProviderSettingsHandle,
  QuireAiResolvedProviderConnection
} from "./types";
import { validateQuireAiProviderSettings } from "./validate";

/**
 * Creates the local provider configuration surface and bootstrap snapshot.
 *
 * @param options - DOM, storage, default Host, and reconnect authorities.
 * @returns Settings action consumed by the Chat header and application bootstrap.
 */
export function createQuireAiProviderSettings(
  options: CreateQuireAiProviderSettingsOptions
): QuireAiProviderSettingsHandle {
  const loaded = options.persistence
    ? { draft: options.persistence.initialDraft, configured: true }
    : loadQuireAiProviderSettings(options.storage, options.defaultHostUrl);
  const initialDraft = loaded.draft;
  let connection = resolveInitialConnection(
    loaded.configured,
    initialDraft,
    options.defaultHostUrl
  );
  const state = shallowReactive({ open: false, theme: defaultTheme, locale: "zh-CN" as AiChatLocale });
  // Each provider saves on its own; the application reconnects once, when the dialog closes after a change.
  let changed = false;
  const host = options.ownerDocument.createElement("div");
  host.className = "qk-classic-ai-provider-settings-mount";
  options.ownerDocument.body.append(host);
  const app = createApp(QuireAiProviderSettings, {
    state,
    initialDraft,
    managed: options.persistence ? options.persistence.scope ?? "team" : undefined,
    description: options.persistence?.description,
    providers: options.providers,
    ownerDocument: options.ownerDocument,
    onClose: () => {
      state.open = false;
      if (changed) { changed = false; options.reconnect(); }
    },
    save: async (draft: QuireAiProviderSettingsDraft) => {
      const validated = validateQuireAiProviderSettings(draft);
      if (options.persistence) await options.persistence.save(validated);
      else saveQuireAiProviderSettings(options.storage, validated);
      changed = true;
      connection = resolveInitialConnection(true, validated, options.defaultHostUrl);
      return validated;
    }
  });
  // 页面上可能同时有多个 Vue 应用，id 前缀避免组件按 id 查找时找到别的应用的元素。
  app.config.idPrefix = `qk-ai-provider-settings-${Array.from(globalThis.crypto.getRandomValues(new Uint32Array(2)), value => value.toString(36)).join("-")}`;
  app.mount(host);

  return {
    get connection() {
      return connection;
    },
    open(presentation) {
      state.theme = presentation?.theme ?? defaultTheme;
      state.locale = presentation?.locale ?? "zh-CN";
      state.open = true;
    },
    destroy() {
      app.unmount();
      host.remove();
    }
  };
}

/**
 * Resolves the current page connection without treating the Host as mandatory.
 *
 * @param configured - Whether the user explicitly saved settings.
 * @param draft - Loaded settings and credential.
 * @param defaultHostUrl - Existing application Host fallback.
 * @returns Browser-direct, Host, or local validation connection.
 */
function resolveInitialConnection(
  configured: boolean,
  draft: QuireAiProviderSettingsDraft,
  defaultHostUrl: string
): QuireAiResolvedProviderConnection {
  if (!configured) {
    return defaultHostUrl.trim().length === 0
      ? { mode: "local" }
      : { mode: "host", hostUrl: defaultHostUrl };
  }
  try {
    const validated = validateQuireAiProviderSettings(draft);
    if (validated.mode === "browser") {
      return {
        mode: "browser",
        catalog: {
          defaultProfileId: validated.defaultProfileId,
          profiles: validated.profiles.map((profile) => ({
            id: profile.id,
            protocol: profile.protocol,
            baseUrl: profile.baseUrl,
            authScheme: profile.authScheme,
            apiKey: profile.apiKey,
            model: profile.model,
            providerLabel: profile.providerLabel,
            maxOutputTokens: profile.maxOutputTokens,
            contextWindowTokens: profile.contextWindowTokens,
            contextBudgetPercent: profile.contextBudgetPercent,
            thinkingLevel: profile.thinkingLevel,
            ...(profile.vision !== undefined && { vision: profile.vision })
          }))
        }
      };
    }
    if (validated.mode === "host") {
      return { mode: "host", hostUrl: validated.hostUrl };
    }
    return { mode: "local" };
  } catch {
    return { mode: "local" };
  }
}

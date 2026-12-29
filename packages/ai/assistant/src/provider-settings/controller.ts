import type { AiChatLocale } from "@quirekit/ai-chat";
import { defaultTheme } from "@quirekit/ui";
import { createApp, shallowReactive } from "vue";
import QuireAiProviderSettings from "./dialog/settings-dialog.vue";
import { createQuireAiProviderState } from "./state";
import type { CreateQuireAiProviderSettingsOptions, QuireAiProviderSettingsHandle } from "./types";

/**
 * Creates the local provider configuration surface and bootstrap snapshot.
 *
 * @param options - DOM, storage, default Host, and reconnect authorities.
 * @returns Settings action consumed by the Chat header and application bootstrap.
 */
export function createQuireAiProviderSettings(
  options: CreateQuireAiProviderSettingsOptions
): QuireAiProviderSettingsHandle {
  const provider = createQuireAiProviderState(options);
  const state = shallowReactive({ open: false, theme: defaultTheme, locale: "zh-CN" as AiChatLocale });
  const host = options.ownerDocument.createElement("div");
  host.className = "qk-classic-ai-provider-settings-mount";
  options.ownerDocument.body.append(host);
  const app = createApp(QuireAiProviderSettings, {
    state,
    initialDraft: provider.draft,
    managed: provider.managed,
    description: provider.description,
    providers: provider.providers,
    ownerDocument: provider.ownerDocument,
    onClose: () => {
      state.open = false;
      provider.close();
    },
    save: provider.save
  });
  // 页面上可能同时有多个 Vue 应用，id 前缀避免组件按 id 查找时找到别的应用的元素。
  app.config.idPrefix = `qk-ai-provider-settings-${Array.from(globalThis.crypto.getRandomValues(new Uint32Array(2)), value => value.toString(36)).join("-")}`;
  app.mount(host);

  return {
    get connection() {
      return provider.connection;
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

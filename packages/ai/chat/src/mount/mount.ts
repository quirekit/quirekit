import { quireIconRegistry, type QuireKitTheme } from "@quirekit/ui";
import { QuireIconProvider, QuireLocaleProvider, QuireThemeProvider } from "@quirekit/ui/vue";
import { createApp, h, shallowReactive } from "vue";
import AiChatWorkspace from "../vue/workspace.vue";
import type { AiChatLayout, AiChatLocale, AiChatStartView, AiChatWorkspaceMount, AiChatWorkspaceMountOptions } from "./types";

/** Reactive host facts read by the mounted workspace. */
interface AiChatMountState {
  /** Current operation-specific host content. */
  operationResult: AiChatWorkspaceMountOptions["operationResult"];
  /** Immutable theme snapshot. */
  theme: QuireKitTheme;
  /** Current product language. */
  locale: AiChatLocale;
  /** Current layout. */
  layout: AiChatLayout;
  /** Content before the first message. */
  startView: AiChatStartView;
  /** Layouts the host arranges. */
  layouts: readonly AiChatLayout[];
}

/**
 * Mounts the AI workspace into a host-agnostic element.
 *
 * @param options - Owner document, conversation and initial host facts.
 * @returns Retained lifecycle the host places, updates and destroys.
 */
export function mountAiChatWorkspace(options: AiChatWorkspaceMountOptions): AiChatWorkspaceMount {
  let onClose = options.onClose;
  let onLayoutChange = options.onLayoutChange;
  const state = shallowReactive<AiChatMountState>({ operationResult: options.operationResult, theme: options.theme, locale: options.locale, layout: options.layout ?? "side", startView: options.startView ?? "page", layouts: options.layouts ?? [] });
  const element = options.ownerDocument.createElement("div");
  element.className = "qk-ai-chat-mount";
  // The workspace owns its own Vue app because the host may bundle a separate
  // runtime; only immutable theme values cross the boundary.
  const app = createApp({
    render: () => h(QuireThemeProvider, { theme: state.theme }, {
      default: () => h(QuireLocaleProvider, { locale: state.locale }, {
        default: () => h(QuireIconProvider, { registry: quireIconRegistry }, {
          default: () => h(AiChatWorkspace, {
            controller: options.controller,
            operationResult: state.operationResult,
            locale: state.locale,
            layout: state.layout,
            startView: state.startView,
            layouts: state.layouts,
            onClose: () => onClose(),
            onLayout: (layout: AiChatLayout) => onLayoutChange?.(layout)
          })
        })
      })
    })
  });
  app.config.idPrefix = `qk-ai-chat-${Array.from(
    globalThis.crypto.getRandomValues(new Uint32Array(2)), value => value.toString(36)
  ).join("-")}`;
  app.mount(element);

  return {
    element,
    update(next) {
      state.operationResult = next.operationResult;
      onClose = next.onClose;
      onLayoutChange = next.onLayoutChange;
      if (state.theme !== next.theme) state.theme = next.theme;
      state.locale = next.locale;
      state.layout = next.layout ?? "side";
      state.startView = next.startView ?? "page";
      if (next.layouts !== undefined && next.layouts.join() !== state.layouts.join()) state.layouts = next.layouts;
    },
    destroy() {
      app.unmount();
      element.remove();
    }
  };
}

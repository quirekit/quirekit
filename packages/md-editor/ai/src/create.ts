import { createQuireAiProviderHost } from "@quirekit/ai-assistant/headless";
import { createQuireAiProviderSettings } from "@quirekit/ai-assistant";
import { mdAssistantContribution } from "./options";
import { mountMdEditorAiPanel } from "./panel";
import type { MdEditorAi, MdEditorAiOptions } from "./types";

/**
 * Assembles the first-party MD Editor assistant: provider settings, model connection and the
 * side panel. Pass `panel` to `panels` and `extensions` to `extensions` of `MdEditor`.
 * @param options - Host document, storage and optional defaults.
 * @returns Panel, editor extensions and a page-level teardown.
 */
export function createMdEditorAi(options: MdEditorAiOptions): MdEditorAi {
  const host = createQuireAiProviderHost(options, createQuireAiProviderSettings);
  const { connection, settings, mounted } = host;
  return mdAssistantContribution(options, {
    mount: context => mountMdEditorAiPanel(context, options, settings, connection, mounted)
  }, host.destroy);
}

import { lazy, Suspense, useMemo } from "react";
import type { createAiDocumentProvider } from "@quirekit/ai-chat-react";
import type { MdEditorPanelContext } from "@quirekit/md-editor/controls";
import { mdAssistantContribution, mdAssistantOptions } from "../options";
import type { MdEditorAiOptions } from "../types";
import type { MdEditorAi } from "./types";

/**
 * @param options - Page-owned provider, document identity and image storage.
 * @returns The same document extension and panel as the Vue binding, rendered by the owning React tree.
 */
export function createMdEditorAi(options: MdEditorAiOptions): MdEditorAi {
  let provider: ReturnType<typeof createAiDocumentProvider> | undefined;
  const Assistant = lazy(async () => {
    const { AiDocumentAssistant, createAiDocumentProvider } = await import("@quirekit/ai-chat-react");
    // The native view loads only on first open. Editors on this page share settings but retain separate SDKs.
    const { host, Settings } = provider = createAiDocumentProvider(options);
    /** @param props - Attached editor. @returns Settings and a conversation retained across layout and locale changes. */
    function Panel({ context }: { context: MdEditorPanelContext }) {
      const document = useMemo(() => mdAssistantOptions(context, options), [context.editor, context.ownerDocument]);
      return <><Settings locale={context.locale}/><AiDocumentAssistant {...document}
        ownerDocument={context.ownerDocument} host={host} locale={context.locale} layout={context.layout}/></>;
    }
    return { default: Panel };
  });
  return mdAssistantContribution(options, {
    render: context => <Suspense fallback={null}><Assistant context={context}/></Suspense>
  }, () => provider?.host.destroy());
}

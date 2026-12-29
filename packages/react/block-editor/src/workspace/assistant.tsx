import { useMemo } from "react";
import { AiDocumentAssistant } from "@quirekit/ai-chat-react";
import { createBlockAssistantOptions } from "@quirekit/block-editor/ai-model";
import type { BlockEditorWorkspaceProps } from "./types";

/**
 * @param props - Retained document, optional application model host and workspace close action.
 * @returns An editor-bound conversation loaded on first use.
 */
export default function BlockAssistant({instance, assistant, close}: Pick<BlockEditorWorkspaceProps, "instance"> & {
  assistant: BlockEditorWorkspaceProps["assistant"]; close: () => void;
}) {
  const document = useMemo(() => createBlockAssistantOptions(instance.editor), [instance.editor]);
  return <AiDocumentAssistant {...typeof assistant === "object" && assistant} {...document}
    locale={instance.locale} onClose={close}/>;
}

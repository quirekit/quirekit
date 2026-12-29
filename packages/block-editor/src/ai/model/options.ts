import type { QuireAiDocumentPanelOptions } from "@quirekit/ai-assistant/headless";
import type { Editor } from "@quirekit/core";
import { createBlockAiDocument } from "../document";

/**
 * @param editor - Canonical document session independently of its mounted renderer.
 * @returns The same document and write policy for native or embedded assistant panels.
 */
export function createBlockAssistantOptions(editor: Editor): Pick<QuireAiDocumentPanelOptions,"createDocument" | "maxModelTurns"> {
  return {
    createDocument: ({authorizeWrite,documentKey}) => createBlockAiDocument(editor,() => authorizeWrite().review,documentKey),
    maxModelTurns: 24
  };
}

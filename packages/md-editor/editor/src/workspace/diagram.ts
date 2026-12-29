import { v4 as uuidv4 } from "uuid";
import { createTextDiagram, type TextDiagramEmbed, type TextDiagramLanguage } from "@quirekit/text-diagram";
import type { EditorState } from "@quirekit/cm-state";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { commitMdPreview } from "../vue/dialogs/intent";
import type { MdDialogIntent } from "../vue/dialogs/types";
import { mdMermaidEnabled, mdTextDiagramsEnabled } from "../presentation/capabilities";

/** @param state - Installed dialects on the source owner. @returns Editable languages for this document. */
export function mdDiagramLanguages(state: EditorState): TextDiagramLanguage[] {
  return [...(state.facet(mdMermaidEnabled) ? ["mermaid" as const] : []),
    ...(state.facet(mdTextDiagramsEnabled) ? ["plantuml" as const, "dot" as const] : [])];
}

/** @param editor - Source owner. @param intent - Original mapped range. @returns A preview-validated edit bound to that exact range. */
export function mdDiagramRequest(editor: MsfeEditor, intent: MdDialogIntent) {
  return {
    document: createTextDiagram(uuidv4(), intent.language ?? "mermaid", intent.body),
    /** @param document - Validated source and selected grammar. @returns Conditional write result. */
    commit(document: TextDiagramEmbed): "saved" | "conflict" | "readonly" {
      if (editor.state.readOnly) return "readonly";
      const { source, language } = document.document;
      if (!mdDiagramLanguages(editor.state).includes(language)) return "conflict";
      return commitMdPreview(editor, intent, source, language) ? "saved" : "conflict";
    },
    /** Drop the source reservation on save or discard. */
    release() { intent.anchor.release(); },
  };
}

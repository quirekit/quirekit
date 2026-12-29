import type { QuireEditor, QuireJSONContent } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import type { ClassicEditorBilingualText, ClassicEditorBlockPresentation, ClassicEditorBlockTypeContribution } from "../../types";

export type { EditorBlockOccurrence as ClassicBlockOccurrence, EditorBlockDragPreview as ClassicBlockDragPreview } from "@quirekit/editor-ui";

/** A block contribution that only needs the document, independent of the workspace registry. */
export type ClassicBlockPreset = Omit<ClassicEditorBlockTypeContribution, "action" | "createContent" | "label"> & {
  readonly label: ClassicEditorBilingualText;
  readonly createContent: (context: { editor: QuireEditor }) => QuireJSONContent | null;
  readonly action: {
    readonly id: string;
    readonly label: ClassicEditorBilingualText;
    readonly order: number;
    readonly run: (context: { editor: QuireEditor }) => boolean;
    readonly canExecute: (context: { editor: QuireEditor }) => boolean;
    readonly isActive: (context: { editor: QuireEditor }) => boolean;
  };
};

/** Optional document-specific preset catalog and semantic handle marks. */
export interface ClassicBlockTools {
  /** Conversions and insertion choices in display order. */
  readonly types: readonly ClassicBlockPreset[];
  /** Resolve the document's style and list identity before using the node fallback. */
  readonly resolve: (node: PMNode, context: { editor: QuireEditor }) => ClassicEditorBlockPresentation | null;
}

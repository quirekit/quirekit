import { CodeBlock, HorizontalRule, StarterKit } from "@quirekit/starter-kit";
import { ClassicEditorCodeBlock } from "./code-block";
import { classicFormattingMarks } from "./formatting/marks";
import type { QuireAnyExtension } from "@quirekit/core";
import { ClassicEditorBlockquote } from "./blockquote";
import { ClassicEditorCode } from "./formatting/code";
import type { ClassicEditorKitOptions } from "./types";

/** StarterKit with Classic's code block in the place of the generic one. */
export const ClassicStarterKit = StarterKit.extend({
  addExtensions() {
    const parent = this.parent as (() => readonly QuireAnyExtension[]) | undefined;
    return (parent?.() ?? []).map(extension => extension.name === CodeBlock.name
      ? ClassicEditorCodeBlock.configure(extension.options)
      : extension);
  }
});

/**
 * Reserve the product replacement slots before collecting StarterKit children.
 * @param options - Classic overrides for the remaining StarterKit children.
 * @returns Shared document structure in canonical registration order.
 */
export function classicDocumentBase(options: Partial<ClassicEditorKitOptions>) {
  return ClassicStarterKit.configure({
    ...options, blockquote: false, bold: false, code: false, horizontalRule: false, italic: false,
    strike: false, underline: false, undoRedo: false
  });
}

/** @returns Direct formatting and ordinary blocks for unmounted Word conversion, where lists are numbered paragraphs. */
export function createClassicEditorDocumentExtensions(): QuireAnyExtension[] {
  return [
    classicDocumentBase({ bulletList: false, listItem: false, listKeymap: false, orderedList: false }),
    ClassicEditorBlockquote, ClassicEditorCode, ...classicFormattingMarks(), HorizontalRule
  ];
}

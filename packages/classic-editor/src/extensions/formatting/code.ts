import { Code } from "@quirekit/starter-kit";

/**
 * Inline code as Word stores it: a character style, so it combines with direct formatting and
 * with revision marks instead of excluding every other mark.
 */
export const ClassicEditorCode = Code.extend({ excludes: "" });

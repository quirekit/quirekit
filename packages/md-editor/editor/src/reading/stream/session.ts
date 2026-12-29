import { MarkdownStream } from "@quirekit/incremark";
import { createMdEditorExtensions } from "../../editor";
import type { MdEditorExtensionOptions } from "../../types";

/** @param options - Product syntax, identical for both native readers. @returns One product preset without an additional parser default. */
export function mdProseOptions(options: MdEditorExtensionOptions = {}) {
  return { preset: false as const, extensions: createMdEditorExtensions(options) };
}

/** Compatibility session sharing the public streaming runtime with the editor product preset. */
export class MdProseStream extends MarkdownStream {
  /** @param options - Product grammar and trusted reading contributions, fixed for this session. */
  constructor(options: MdEditorExtensionOptions = {}) {
    super(mdProseOptions(options));
  }
}

import type { QuireEditorProps } from "@quirekit/core";
import { Plugin } from "@quirekit/pm";
import { prepareWordHtmlListPaste } from "./html";
import { rewriteWordHtmlLists } from "./copy/rewrite";

/**
 * @param paragraphTypes - Registered numbering paragraphs.
 * @returns External HTML list paste preparation and list structure for copied HTML.
 */
export function createWordNumberingClipboardPlugin(paragraphTypes: readonly string[]): Plugin {
  const props: QuireEditorProps = {
    quireClipboardResourcePaste: context => prepareWordHtmlListPaste(context, paragraphTypes),
    quireClipboardHtml: (context, view) => rewriteWordHtmlLists(context, view.state.doc.attrs)
  };
  return new Plugin({ props });
}

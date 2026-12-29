import { mdSourceDefaults } from "../editor";
import { mdPlaceholderExtensions } from "../presentation/placeholder";
import { mdSearchKeymap } from "../search/mode";
import { withDocumentReferences } from "../vue/document-links/features";
import { mdEditorMessages } from "../vue/messages";
import { mdShortcutKeymap } from "../vue/shortcuts/keymap";
import { createMdControlExtensions } from "./extensions";
import type { MdWorkspaceBindings, MdWorkspaceOptions } from "./types";

/**
 * @param options - Initial document, feature overrides and host contributions.
 * @param host - Framework bindings for the mounted workspace.
 * @returns Source session options with a single control and plugin precedence.
 */
export function createMdWorkspaceOptions(options: MdWorkspaceOptions, host: MdWorkspaceBindings) {
  const { locale } = host;
  const text = mdEditorMessages[locale];
  const readOnly = options.readOnly ?? false;
  const view = options.view === "reading" ? "document" : options.view ?? "document";
  const { inlineBoundaries, editingBoundaries, imageSource, images, containers, extras } = options;
  return {
    ...mdSourceDefaults(view, options.codeLanguages),
    ...(options.markdown === undefined ? {} : { markdown: options.markdown }),
    readOnly, label: options.label ?? text.editor,
    extensions: createMdControlExtensions(locale, host.controls, {
      view,
      ...(inlineBoundaries && { inlineBoundaries }),
      ...(editingBoundaries && { editingBoundaries }),
      ...(imageSource && { imageSource }),
      ...(options.whiteboardExtensions && { whiteboardExtensions: options.whiteboardExtensions }),
      ...(images && { images }),
      ...(containers !== undefined && { containers }),
      ...(extras !== undefined && { extras }),
      features: withDocumentReferences(options.features, options.documentLinks),
      // Built-in shortcuts and visibility rules precede caller extensions. Auxiliary
      // listeners must see the final host features in the same order on both hosts.
      extensions: [
        host.viewport, { id: "md-shortcuts", extensions: mdShortcutKeymap(host.shortcut) },
        { id: "md-search", extensions: mdSearchKeymap }, host.slash,
        ...mdPlaceholderExtensions(readOnly, options.placeholder, text),
        ...(host.properties ? [host.properties] : []), ...(options.extensions ?? []),
        ...(options.blockControls === false ? [] : [host.blocks()]),
        ...(host.comments ?? []), ...host.pickers,
      ],
    }, host.edit, host.graphics),
  };
}

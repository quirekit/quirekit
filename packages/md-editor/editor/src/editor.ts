import { createMsfeEditor, type AnyExtension, type MsfeEditor } from "@quirekit/msfe-core";
import { StarterKit } from "@quirekit/msfe-starter-kit";
import { image } from "@quirekit/msfe-image";
import { ProsePresentation } from "./presentation/extension";
import { ProseHeading, ProseBold, ProseBlockquote, ProseListMarkers, ProseEmphasis, ProseInlineCode,
  ProseStrikethrough, ProseTable, ProseContainer, ProseCodeBlock, ProseHorizontalRule, ProseLink } from "./presentation/features";
import type { MdEditorExtensionOptions, MdEditorOptions } from "./types";
import { mdExtraExtensions } from "./presentation/extras";
import { mdCodeLanguages } from "./code/languages";
import { configuredInlineBoundaries } from "./presentation/inline";
import { setMdImageStorage } from "./images/diagram";

/** @param options - Explicit feature customization. @returns A complete source-first product preset with shared Prose presentation. */
export function createMdEditorExtensions(options: MdEditorExtensionOptions = {}): readonly AnyExtension[] {
  return [StarterKit.configure({ heading: ProseHeading, bold: ProseBold, blockquote: ProseBlockquote,
    listMarkers: ProseListMarkers, emphasis: ProseEmphasis, inlineCode: ProseInlineCode, strikethrough: ProseStrikethrough,
    table: ProseTable, codeBlock: ProseCodeBlock, horizontalRule: ProseHorizontalRule, link: ProseLink, ...configuredImage(options), ...options.features }),
  ...(options.containers === false ? [] : [ProseContainer.configure(options.containers ?? {})]),
  ...mdExtraExtensions(options.extras),
  ProsePresentation.configure({ editingMode: options.view === "preview" ? "markdown" : "document", inlineBoundaries: configuredInlineBoundaries(options),
    editingBoundaries: options.editingBoundaries ?? [] }), ...options.extensions ?? []];
}

/**
 * Configures the default image feature with the host's address mapping and storage.
 * @param options - Product options.
 * @returns An image feature override, or nothing when neither is set.
 */
function configuredImage(options: MdEditorExtensionOptions): { readonly image?: AnyExtension } {
  const { imageSource, images } = options;
  if (!imageSource && !images) return {};
  return { image: image({
    ...(imageSource ? { resolve: async (source: string, signal: AbortSignal) => {
      const resolved = await imageSource(source, signal);
      return typeof resolved === "string" ? { url: resolved } : resolved;
    } } : {}),
    ...(images ? { upload: images } : {}),
  }) };
}

/**
 * @param view - Editable projection for the initial source.
 * @param languages - Explicit fence language catalog, including an empty catalog.
 * @returns Engine defaults used with or without workspace controls.
 */
export function mdSourceDefaults(view: MdEditorOptions["view"], languages: MdEditorOptions["codeLanguages"]) {
  return { mode: view === "source" ? "source" : "live", codeLanguages: languages ?? mdCodeLanguages } as const;
}

/** @param options - Mount target, initial source and explicit product configuration. @returns The unchanged public MSFE instance contract. */
export function createMdEditor(options: MdEditorOptions): MsfeEditor {
  const { features, containers, extensions, view, inlineBoundaries, editingBoundaries, extras, imageSource, images, ...editor } = options;
  const instance = createMsfeEditor({ ...editor, ...mdSourceDefaults(view, options.codeLanguages),
    extensions: createMdEditorExtensions({ ...(view ? { view } : {}), ...(inlineBoundaries ? { inlineBoundaries } : {}), ...(editingBoundaries ? { editingBoundaries } : {}), ...(features ? { features } : {}),
      ...(containers === undefined ? {} : { containers }), ...(extras === undefined ? {} : { extras }), ...(extensions ? { extensions } : {}),
      ...(imageSource ? { imageSource } : {}), ...(images ? { images } : {}) }) });
  // Diagram previews upload through the same storage as pasted images.
  setMdImageStorage(instance, images);
  return instance;
}

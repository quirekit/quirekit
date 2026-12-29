import { flattenExtensions, type QuireAnyExtension, type QuireEditorContent, type QuireJSONContent } from "@quirekit/core";
import type { ClassicEditorOpenDocumentContext, ClassicEditorPlugin } from "../types";

/** The part of a plugin that prepares opened documents. */
type OpeningPlugin = Pick<ClassicEditorPlugin, "openDocument">;

/** Extension names that bind the session to a shared document. */
const collaborationExtensionNames = new Set(["collaboration", "collaborationSteps"]);

/**
 * Runs every plugin's `openDocument` in installation order on a document about to be opened.
 * Content that is not a canonical JSON document, such as HTML or text, opens unchanged.
 * @param document - Content being opened.
 * @param plugins - Plugins active for the session.
 * @param context - Clock and session facts of this opening.
 * @returns The content the editor should open.
 */
export function openClassicEditorDocument<Content extends QuireEditorContent>(
  document: Content, plugins: readonly OpeningPlugin[], context: ClassicEditorOpenDocumentContext
): Content {
  if (!isJsonDocument(document)) return document;
  let next: QuireJSONContent = document;
  for (const plugin of plugins) next = plugin.openDocument?.(next, context) ?? next;
  return next as Content;
}

/**
 * @param plugins - Plugins active for the session.
 * @returns Whether any plugin prepares opened documents, so session facts need reading at all.
 */
export function hasClassicEditorOpenDocumentHooks(plugins: readonly OpeningPlugin[]): boolean {
  return plugins.some(plugin => plugin.openDocument !== undefined);
}

/**
 * @param extensions - Flat extension list of the session, as Core resolves it.
 * @returns Whether a collaboration extension shares the session's document.
 */
export function isCollaborativeClassicSession(extensions: readonly QuireAnyExtension[]): boolean {
  return extensions.some(extension => collaborationExtensionNames.has(extension.name));
}

/**
 * Opens a host's initial content through the session plugins, reading the session facts only when a plugin needs them.
 * @param content - Initial editor content, if any.
 * @param plugins - Plugins active for the session.
 * @param session - Clock, editability and the session's extension tree.
 * @returns The content the editor should open.
 */
export function openClassicSessionDocument<Content extends QuireEditorContent>(
  content: Content | undefined, plugins: readonly OpeningPlugin[],
  session: { readonly now?: (() => Date) | undefined; readonly editable: boolean; readonly extensions: readonly QuireAnyExtension[] }
): Content | undefined {
  if (content === undefined || !hasClassicEditorOpenDocumentHooks(plugins)) return content;
  return openClassicEditorDocument(content, plugins, { now: session.now ?? (() => new Date()), editable: session.editable,
    collaborative: isCollaborativeClassicSession(flattenExtensions([...session.extensions])) });
}

/** @param content - Editor content. @returns Whether it is a canonical JSON document node. */
function isJsonDocument(content: unknown): content is QuireJSONContent {
  return typeof content === "object" && content !== null && !Array.isArray(content) && (content as { type?: unknown }).type === "doc";
}

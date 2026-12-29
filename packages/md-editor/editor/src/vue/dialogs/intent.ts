import { textDiagramMarkdown, type TextDiagramLanguage } from "@quirekit/text-diagram";
import { insertMarkdownBlock } from "../../commands/insert";
import { replaceMdPreview } from "../../commands/preview";
import { textDiagramLanguage, textDiagramTemplates } from "@quirekit/text-diagram";
import { sourceDocument, readSourceDestination, decodeMarkdownString, type MsfeEditor, type MsfeTarget } from "@quirekit/msfe-core";
import { EditorSelection, type EditorState } from "@quirekit/cm-state";
import type { MdDialogIntent, MdDialogKind } from "./types";
import { mdMermaidEnabled } from "../../presentation/capabilities";
import { canEditMdLink } from "../../commands/destination";

/**
 * The address as the author wrote it. Parsed destinations are URI-normalized, which percent-encodes non-ASCII
 * paths; editing that form would show `%E8…` and rewrite readable source on an unchanged apply.
 * @param state - Source state. @param destination - Parsed destination.
 * @returns Inline source text, or the decoded URL for references and autolinks.
 */
function writtenUrl(state: EditorState, destination: NonNullable<ReturnType<typeof readSourceDestination>>): string {
  if (destination.kind === "inline") return decodeMarkdownString(state.sliceDoc(destination.urlFrom, destination.urlTo));
  try { return decodeURI(destination.url); } catch { return destination.url; }
}

/** @param editor - Source owner. @param kind - Product editing family. @param target - Optional toolbar capture. @param body - Initial diagram template.
 * @returns An independently owned source anchor; refusal never moves the user's selection. */
export function createDialogIntent(editor: MsfeEditor, kind: MdDialogKind, target?: MsfeTarget, body?: string): MdDialogIntent | null {
  const current = editor.captureTarget();
  if (editor.state.readOnly || current.selection.ranges.length !== 1 || (target ?? current).selection.ranges.length !== 1
    || target && (target.documentId !== current.documentId || target.instanceId !== current.instanceId || target.revision !== current.revision)) return null;
  const range = (target ?? current).selection.main;
  if (kind === "link" && !editor.can(state => canEditMdLink(state) ? {} : null, target ?? current)) return null;
  const feature = kind === "inlineMath" || kind === "displayMath" ? "math" : kind;
  const diagram = kind === "mermaid" || kind === "textDiagram";
  const match = (diagram ? ["mermaid", "textDiagram"].flatMap(name => editor.querySource(name, range).matches) : editor.querySource(feature, range).matches)
    .filter(item => item.from <= range.from && item.to >= range.to)
    .sort((a, b) => a.to - a.from - (b.to - b.from))[0];
  const destination = match && (kind === "link" || kind === "image") ? readSourceDestination(sourceDocument(editor.state), match.node) : null;
  const initial = editor.state.sliceDoc(range.from, range.to);
  const language = diagram ? textDiagramLanguage(String(match?.attrs.language ?? (editor.state.facet(mdMermaidEnabled) ? "mermaid" : "plantuml"))) ?? "mermaid" : undefined;
  return { ...(language ? { language } : {}), kind: match && feature === "math" ? match.attrs.display ? "displayMath" : "inlineMath" : kind,
    anchor: editor.captureAnchor(match ?? range), existing: !!match,
    ...(kind === "link" ? { editableLabel: destination && match
      ? !match.node.children().some(child => child.from >= destination.labelFrom && child.to <= destination.labelTo && !["Escape", "Entity", "URL"].includes(child.kind))
        && !/[\r\n]/u.test(editor.state.sliceDoc(destination.labelFrom, destination.labelTo))
      : range.empty } : {}),
    body: String(match?.attrs.text ?? body ?? (feature === "math" ? initial || "x^2" : diagram ? textDiagramTemplates(editor.element?.closest("[lang]")?.getAttribute("lang") ?? "zh-CN").find(item => item.language === language)!.source : "")),
    url: destination ? writtenUrl(editor.state, destination) : "", title: destination?.title ?? "",
    label: destination ? destination.kind === "autolink" ? editor.state.sliceDoc(destination.labelFrom, destination.labelTo)
      : decodeMarkdownString(editor.state.sliceDoc(destination.labelFrom, destination.labelTo)) : initial };
}

/**
 * @param editor - Active source owner.
 * @param intent - Captured math or diagram target.
 * @param source - Validated exact source.
 * @param language - Selected diagram dialect.
 * @returns Whether the original selection accepted exactly one transaction.
 */
export function commitMdPreview(editor: MsfeEditor, intent: MdDialogIntent, source: string, language: TextDiagramLanguage = "mermaid"): boolean {
  const diagram = intent.kind === "mermaid" || intent.kind === "textDiagram";
  const target = intent.anchor.target();
  if (!target || editor.state.readOnly) return false;
  if (intent.insert) {
    const payload = intent.kind === "inlineMath" ? `$${source}$` : intent.kind === "displayMath" ? `$$\n${source}\n$$` : textDiagramMarkdown(language, source);
    return intent.insert(payload);
  }
  const command = intent.existing ? replaceMdPreview(source, diagram ? language : undefined)
    : intent.kind === "inlineMath" ? () => ({ changes: { from: target.selection.main.from, to: target.selection.main.to, insert: `$${source}$` } })
      : insertMarkdownBlock(intent.kind === "displayMath" ? `$$\n${source}\n$$`
        : diagram ? textDiagramMarkdown(language, source) : source);
  return editor.run(command, target).ok;
}


/** @param request - Source coordinates captured by the preview. @returns A draft anchored to that preview. */
export function createPreviewIntent(request: import("@quirekit/msfe-markdown-extras").PreviewEditRequest): MdDialogIntent | null {
  const target = { ...request.editor.captureTarget(), selection: EditorSelection.single(request.range.from, request.range.to) };
  return createDialogIntent(request.editor, request.kind, target);
}

import { syntaxTree } from "@quirekit/cm-language";
import { EditorView } from "@quirekit/cm-view";
import { isSafeDestination, readSourceDestination, readSourcePresentation, sourceDocument, sourceNode, type MsfeEditor } from "@quirekit/msfe-core";
import type { MdLinkContext } from "./types";

import { openLinkDestination } from "@quirekit/msfe-link";
import { removeMdLink } from "../../commands/destination";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import type { ClipboardWriteRequest } from "@quirekit/ui/shared";
import type { MdEditorLocale } from "../../types";
import { mdEditorMessages } from "../messages";

/**
 * Activates clicked Markdown links only. The native observer does no source or geometry work during idle typing.
 * @param owner - Mounted editor.
 * @param publish - Context rendered by the active UI framework.
 * @returns Current source-intent lifetime and listener teardown.
 */
export function bindMdLinkContext(owner:MsfeEditor,publish:(value:MdLinkContext | null) => void) {
  let current:MdLinkContext | null = null;
  let unsubscribe:(() => void) | undefined;
  /** Releases source ownership and the open-only state subscription. */
  function close():void {
    if (!current) return;
    unsubscribe?.(); unsubscribe = undefined;
    current.anchor.release(); current = null;
    publish(null);
  }
  const element = owner.element, win = element.ownerDocument.defaultView!;
  /** @param event - Completed pointer activation, after the editor has positioned the caret. */
  function click(event: MouseEvent): void {
    close();
    if (owner.mode !== "live" || event.button !== 0 || event.detail > 1 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const view = EditorView.findFromDOM(element), selection = owner.state.selection;
    if (!view || view.composing || readSourcePresentation(view.state).composing || selection.ranges.length !== 1 || !selection.main.empty) return;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[data-msfe-url]:not([data-msfe-text-link])") : null;
    if (!link || !element.contains(link)) return;
    // Resolve only the hit's ancestor chain. The outer Link/Autolink owns nested URL tokens.
    const position = view.posAtDOM(link), tree = syntaxTree(owner.state);
    let node = tree.resolveInner(position, 1), candidate = null;
    for (;;) {
      if (node.name === "Link" || node.name === "Autolink") { candidate = node; break; }
      if (node.name === "URL") candidate = node;
      if (node.name === "Image" || node.name === "LinkReference") return;
      if (!node.parent) break;
      node = node.parent;
    }
    if (!candidate) return;
    const destination = readSourceDestination(sourceDocument(owner.state), sourceNode(candidate));
    if (!destination || !isSafeDestination(destination.url) || destination.url !== link.dataset.msfeUrl) return;
    const rect = link.getBoundingClientRect();
    current = { anchor: owner.captureAnchor(candidate), url: destination.url, position: { left: `${rect.left}px`, top: `${rect.bottom}px` } };
    publish(current);
    // Only source, selection and interaction ownership invalidate the task.
    // Parser/measurement effects must not dismiss a card immediately after activation.
    unsubscribe = owner.subscribeState({
      select: state => {
        const presentation = readSourcePresentation(state);
        return [state.doc, state.selection, state.readOnly, presentation.mode, presentation.composing, owner.documentScope] as const;
      },
      equal: (before, after) => before.every((value, index) => value === after[index]),
      change: close,
    });
  }
  element.addEventListener("click", click);
  win.addEventListener("scroll", close, { capture: true, passive: true });
  win.addEventListener("resize", close);
  /** Remove this listener group before allowing a different task to take focus. */
  function dispose():void {
    element.removeEventListener("click",click);
    win.removeEventListener("scroll",close,true);
    win.removeEventListener("resize",close);
    close();
  }
  return {close,dispose};
}

/** @param context - Selected link with a normalized address. @returns Original readable spelling where it can be decoded. */
export function mdDisplayUrl(context:MdLinkContext):string {
  try { return decodeURI(context.url); } catch { return context.url; }
}

/**
 * @param locale - Product language.
 * @param readOnly - Whether editing is currently prohibited.
 * @param copying - Whether another clipboard write is pending.
 * @returns Shared link toolbar including permissions.
 */
export function mdLinkActions(locale:MdEditorLocale,readOnly:boolean,copying:boolean):QuireKitToolbarEntry[] {
  const text = mdEditorMessages[locale];
  return [
    { value:"open", icon:"externalLink", label:text.openTextLink },
    { value:"edit", icon:"edit", label:text.editLink, disabled:readOnly },
    { value:"copy", icon:"copy", label:text.copyLink, disabled:copying },
    { value:"remove", icon:"linkOff", label:text.removeLink, disabled:readOnly },
  ];
}

/**
 * @param owner - Source owner and navigation policy.
 * @param context - Current link occurrence.
 * @param value - Selected toolbar command.
 * @param copy - UI clipboard writer preserving native permission and write ordering.
 * @returns Reserved focus transfer or feedback key. Callers transfer focus only once their popup closes.
 */
export function applyMdLinkAction(owner:MsfeEditor,context:MdLinkContext,value:string,copy:(request:ClipboardWriteRequest) => Promise<void>) {
  const target = context.anchor.target();
  if (!target) return "close" as const;
  if (value === "open") {
    try { return openLinkDestination(owner.state,owner.element.ownerDocument,context.url) ? "close" as const : "openLinkFailed" as const; }
    catch { return "openLinkFailed" as const; }
  }
  if (value === "copy") {
    let copied = false;
    return copy({ownerDocument:owner.element.ownerDocument,readValue:() => context.url,timeout:2000,onSuccess:() => { copied = true; },onError:() => { copied = false; }})
      .then(() => copied ? "linkCopied" as const : "copyLinkFailed" as const);
  }
  if (owner.state.readOnly) return "close" as const;
  if (value === "edit") return {target};
  return value === "remove" && owner.run(removeMdLink(),target).ok ? "focus" as const : "rejected" as const;
}

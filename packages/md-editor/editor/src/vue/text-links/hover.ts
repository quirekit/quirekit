import { EditorView } from "@quirekit/cm-view";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { loadTextLinkCard, matchTextLinkUrl } from "@quirekit/msfe-link";
import type { MdDocumentLinks } from "../../commands/types";
import type { MdLinkPreview } from "../links/types";

const openDelay = 300, closeDelay = 180;

/**
 * @param editor - Mounted source owner.
 * @param preview - Optional host document loader.
 * @param publish - React or Vue surface accepting a resolved card.
 * @returns Hover and cleanup operations. One delegated listener pair serves every link, with no typing subscription.
 */
export function bindMdLinkHover(editor:MsfeEditor,preview:MdDocumentLinks["preview"],publish:(value:MdLinkPreview | null) => void) {
  const root = editor.element, win = root.ownerDocument.defaultView!;
  let current:HTMLElement | null = null, controller:AbortController | undefined;
  let openTimer:ReturnType<typeof setTimeout> | undefined, closeTimer:ReturnType<typeof setTimeout> | undefined;

  /** Dismiss and cancel the active request so a late resolution cannot resurrect a card. */
  function close():void {
    clearTimeout(openTimer); clearTimeout(closeTimer);
    controller?.abort(); controller = undefined;
    if (current) publish(null);
    current = null;
  }
  /** @param link - Link under a settled pointer. */
  async function load(link:HTMLElement):Promise<void> {
    if (!link.isConnected || current !== link) return;
    const request = controller = new AbortController(), url = link.dataset.msfeUrl ?? "";
    const document = link.dataset.msfeReference === "document";
    try {
      // Host reference links and text rule targets have distinct provider contracts.
      const view = EditorView.findFromDOM(root), id = link.dataset.msfeTextLink;
      const target = document || !view ? null : id ? {id,text:link.textContent ?? ""} : matchTextLinkUrl(view.state,url);
      const content = target && view && await loadTextLinkCard(view.state,target.id,target.text,request.signal);
      const data = document && preview ? await preview(url,request.signal) : null;
      if (request.signal.aborted || current !== link || !link.isConnected) return;
      if (!data && !content) { close(); return; }
      const rect = link.getBoundingClientRect(), anchor = {left:rect.left + "px",top:rect.bottom + "px"};
      publish(data ? {preview:data,url,anchor} : {content:content!,url,anchor});
    } catch { if (!request.signal.aborted) close(); }
  }
  /** @param target - Delegated native event target. @returns Eligible source link, if any. */
  function match(target:EventTarget | null):HTMLElement | null {
    if (!(target instanceof Element)) return null;
    const link = target.closest<HTMLElement>("a[data-msfe-text-link],a[data-msfe-url]");
    if (!link || !root.contains(link)) return null;
    const reference = link.dataset.msfeReference;
    return !reference || reference === "document" && preview ? link : null;
  }
  /** @param event - Native entry, including moves inside a link. */
  function over(event:PointerEvent):void {
    const link = match(event.target);
    if (!link) return;
    if (link === current) { keepOpen(); return; }
    close(); current = link;
    openTimer = setTimeout(() => void load(link),openDelay);
  }
  /** @param event - Leave a link, allowing time for the pointer to enter its preview. */
  function out(event:PointerEvent):void {
    if (current && match(event.target) === current && match(event.relatedTarget) !== current) scheduleClose();
  }
  /** Keep the active card until the pointer leaves it. */
  function keepOpen():void { clearTimeout(closeTimer); }
  /** A short grace period allows the pointer to cross the gap to the card. */
  function scheduleClose():void {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(close,closeDelay);
  }
  root.addEventListener("pointerover",over);
  root.addEventListener("pointerout",out);
  win.addEventListener("scroll",close,{capture:true,passive:true});
  /** Drop every document and provider resource at unmount. */
  function dispose():void {
    root.removeEventListener("pointerover",over);
    root.removeEventListener("pointerout",out);
    win.removeEventListener("scroll",close,true);
    close();
  }
  return {close,keepOpen,scheduleClose,dispose};
}

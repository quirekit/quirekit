import { mdScrollportBounds } from "./scrollport";
import { placeMdCaretPopup, type MdCaretAnchor, type MdCaretPopupSize } from "./caret-placement";
import type { MdCaretPopupOptions } from "./types";

/**
 * @param anchor - Stable document-layer line.
 * @param size - Natural box including its non-scrolling chrome.
 * @param cap - Presentation's scrolling height limit.
 * @returns Styles in layer pixels. Hide the first measurement before its side is known.
 */
function presentation(anchor:MdCaretAnchor | null, size:(MdCaretPopupSize & {chrome:number}) | null, cap:number) {
  const placement = anchor && placeMdCaretPopup(anchor,size ?? {width:0,height:0});
  const style = placement ? {
    left: placement.left + "px",
    ...(placement.side === "bottom" ? { top:placement.edge + "px" } : { bottom:"calc(100% - " + placement.edge + "px)" }),
    ...(size ? { "--md-caret-popup-height": Math.min(cap,placement.maxHeight - size.chrome) + "px" } : { visibility:"hidden" as const }),
  } : undefined;
  return { placement, ready: !!placement && !!size, style };
}

/**
 * @param options - Native editor and popup callbacks for this session.
 * @param publish - Updates the framework's view after a geometry change.
 * @returns A caret projection which stays attached to the document while scrolling.
 */
export function createMdCaretPositioner(options:MdCaretPopupOptions, publish:(value:ReturnType<typeof presentation>) => void) {
  let revision:unknown, anchor:MdCaretAnchor | null = null, surface:HTMLElement | null = null;
  let size:(MdCaretPopupSize & {chrome:number}) | null = null;
  /** @returns Current document-space placement. */
  function read() { return presentation(anchor,size,options.cap()); }
  /** @param layer - Document-local overlay origin, independent of the editor's viewport scroll offset. */
  function update(layer: HTMLElement | null | undefined):void {
    const origin = layer?.getBoundingClientRect();
    if (!origin) { anchor = null; publish(read()); return; }
    const line = options.line(), left = line.left - origin.left, top = line.top - origin.top, next = options.revision();
    if (anchor && next === revision && Math.abs(anchor.left - left) < 0.5 && Math.abs(anchor.top - top) < 0.5) return;
    revision = next;
    const bounds = mdScrollportBounds(options.element());
    anchor = { left, top, bottom: top + line.height, layerWidth: origin.width,
      clearTop: Math.max(bounds.top,options.chromeBottom()) - origin.top, clearBottom: bounds.bottom - origin.top };
    publish(read());
  }
  /** Measure natural content, even when the scroller is constrained by the previous placement. */
  function measure():void {
    const scroller = surface?.querySelector<HTMLElement>(options.scroller);
    if (!surface || !scroller) return;
    const chrome = surface.offsetHeight - scroller.offsetHeight;
    size = {width:surface.offsetWidth,height:chrome + Math.min(options.cap(),scroller.scrollHeight),chrome};
    publish(read());
  }
  /** @param element - Popup surface in the document layer. @returns Cleanup tied to its physical lifetime. */
  function attach(element:HTMLElement) {
    const doc = element.ownerDocument, Observer = doc.defaultView?.ResizeObserver, observer = Observer ? new Observer(measure) : null;
    /** @param event - Native pointerdown, captured before the menu or editor can cancel it. */
    function outside(event:PointerEvent):void { if (!element.contains(event.target as Node | null)) options.dismiss(); }
    surface = element;
    observer?.observe(element);
    measure();
    doc.addEventListener("pointerdown",outside,true);
    return () => {
      observer?.disconnect();
      doc.removeEventListener("pointerdown",outside,true);
      surface = null; size = null;
    };
  }
  return { read, update, attach, measure };
}

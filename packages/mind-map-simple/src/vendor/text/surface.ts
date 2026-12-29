/**
 * Off-screen host whose shadow root keeps measured text out of the page's style invalidation. Page rules do not
 * reach it, so it carries the mount's text rendering mode; without it WebKit measures text too narrow.
 */
const HOST_STYLE = "text-rendering:geometricPrecision;position:fixed;left:-100%;top:-100%;width:2px;height:2px;opacity:0;overflow:hidden;contain:strict;pointer-events:none;";

/** One host for every map on the page: adding or removing it is itself a page-wide style change. */
let shared: { /** Element in the body. */ readonly host: HTMLElement; /** Measuring root. */ readonly root: ShadowRoot } | undefined;
/** Whether the vendor's own measuring SVG already lives in the shared root. */
let vendorIsolated = false;

/**
 * Text is changed and measured hundreds of times while a map opens; in the page's own tree every change re-evaluates
 * its relational selectors (`:has()`), which costs more than the measurement.
 * @returns Persistent hidden root for measuring; inherited fonts still apply.
 */
export function measureRoot(): ShadowRoot {
  if (!shared) {
    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.style.cssText = HOST_STYLE;
    shared = { host, root: host.attachShadow({ mode: "open" }) };
  }
  // Also restores the host after the page replaced the body's content.
  if (!shared.host.isConnected) document.body.append(shared.host);
  return shared.root;
}

/**
 * Moves the vendor's measuring SVG, which it appends to the body on first use, into the shared root.
 * The vendor only checks that this SVG has a parent, so it keeps using it there.
 */
export function isolateVendorMeasuring(): void {
  const root = measureRoot();
  if (vendorIsolated) return;
  const parser = Array.from(document.body.children).find(element => element instanceof SVGSVGElement
    && element.getAttribute("focusable") === "false" && element.getAttribute("aria-hidden") === "true" && element.style.left === "-100%");
  if (parser) { root.append(parser); vendorIsolated = true; }
}

/**
 * Lets a map draw its first pass away from the page. Topics are inserted and measured in turn, and in the page's
 * tree each insertion makes the next measurement recalculate styles for the whole document.
 * @param canvas - Root SVG of a map that is not shown yet, so moving it loses no focus or pointer state.
 * @returns Puts the canvas back where it was; safe to call more than once.
 */
export function isolateFirstDraw(canvas: SVGElement): () => void {
  const parent = canvas.parentNode, next = canvas.nextSibling;
  if (!parent) return () => {};
  const root = measureRoot(), surface = document.createElement("div");
  surface.lang = (parent as HTMLElement).lang;
  surface.append(canvas);
  root.append(surface);
  return () => {
    if (canvas.parentNode !== surface) return;
    parent.insertBefore(canvas, next);
    surface.remove();
  };
}

import type { MsfePreviewState } from "./types";

/** Placeholder height while a preview has no picture yet. */
const PLACEHOLDER_HEIGHT = 160;

/** @param element - Element inside the preview. @returns Messages in the language of the preview's nearest `lang` ancestor. */
function messages(element: HTMLElement): { readonly loading: string; readonly failed: string } {
  return element.closest<HTMLElement>("[lang]")?.lang.toLowerCase().startsWith("en")
    ? { loading: "Loading preview…", failed: "Preview unavailable" }
    : { loading: "正在加载预览…", failed: "预览无法显示" };
}

/** @param document - Owner document. @returns A 16px ring with one open quarter in the current text color, wrapped in an HTML box so its rotation is composited. */
function spinnerIcon(document: Document): HTMLSpanElement {
  const box = document.createElement("span"), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  box.style.cssText = "display:block;flex:none;width:16px;height:16px"; box.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 16 16"); svg.setAttribute("width", "16"); svg.setAttribute("height", "16"); svg.style.display = "block";
  for (const [opacity, dash] of [["0.25", ""], ["1", "9.4 28"]] as const) {
    const ring = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    const attributes: Record<string, string> = { cx: "8", cy: "8", r: "6", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", opacity };
    for (const [key, value] of Object.entries(attributes)) ring.setAttribute(key, value);
    if (dash) ring.setAttribute("stroke-dasharray", dash);
    svg.append(ring);
  }
  box.append(svg);
  return box;
}

/**
 * Shows a placeholder in `figure` while `image` has no loaded picture, and a message instead of a
 * broken image when the picture fails. Visibility uses inline display because preview images carry
 * an inline `display`, which would override the `hidden` attribute.
 * @param figure - Preview frame owning `image`.
 * @param image - Picture element whose source the caller sets.
 * @returns State the preview switches as its source changes.
 */
export function bindPreviewState(figure: HTMLElement, image: HTMLImageElement): MsfePreviewState {
  const placeholder = figure.ownerDocument.createElement("div"), display = image.style.display || "block";
  placeholder.setAttribute("role", "status");
  placeholder.style.cssText = `display:none;align-items:center;justify-content:center;gap:8px;height:${PLACEHOLDER_HEIGHT}px;`
    + "color:var(--qk-color-text-muted,#64748b);font-size:13px";
  figure.insertBefore(placeholder, image);
  let spin: Animation | undefined;
  /** @returns Whether the image currently shows a decoded picture. */
  const shown = () => Boolean(image.getAttribute("src")) && image.complete && image.naturalWidth > 0;
  /** @param state - Placeholder content to show, null to show the picture, or "empty" to show nothing. */
  function present(state: "loading" | "failed" | "empty" | null): void {
    spin?.cancel(); spin = undefined;
    image.style.display = state ? "none" : display;
    if (state === "empty") { placeholder.style.display = "none"; figure.removeAttribute("aria-busy"); return; }
    placeholder.style.display = state ? "flex" : "none";
    figure.setAttribute("aria-busy", String(state === "loading"));
    if (!state) return;
    const text = messages(figure);
    placeholder.setAttribute("aria-label", state === "failed" ? text.failed : text.loading);
    if (state === "failed") { placeholder.replaceChildren(text.failed); return; }
    const spinner = spinnerIcon(figure.ownerDocument);
    placeholder.replaceChildren(spinner, text.loading);
    // A transform animation keeps turning on the compositor while the host draws pictures on the main thread.
    const still = figure.ownerDocument.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!still && typeof spinner.animate === "function") {
      spin = spinner.animate([{ transform: "rotate(0turn)" }, { transform: "rotate(1turn)" }], { duration: 800, iterations: Infinity });
    }
  }
  const loaded = () => present(null), broken = () => present("failed");
  image.addEventListener("load", loaded); image.addEventListener("error", broken);
  return {
    loading() { if (!shown()) present("loading"); },
    failed() { broken(); },
    empty() { present("empty"); },
    destroy() { spin?.cancel(); image.removeEventListener("load", loaded); image.removeEventListener("error", broken); placeholder.remove(); },
  };
}

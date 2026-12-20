const ignored = new Set(["script", "style", "template", "noscript", "title", "xml", "iframe", "object", "svg"]);
const blocks = new Set(["address", "article", "blockquote", "div", "h1", "h2", "h3", "h4", "h5", "h6", "li", "p", "pre", "section"]);

/** @param element - Clipboard element in an inert document.
 * @returns Whether the fragment explicitly omits this element from display. */
export function omitted(element: Element): boolean {
  const style = (element as HTMLElement).style;
  return ignored.has(element.localName) || element.hasAttribute("hidden") || style?.display === "none"
    || style?.visibility === "hidden" || style?.visibility === "collapse";
}

/** @param element - Cell or inline element. @param inherited - Parent's whitespace policy.
 * @returns Whether literal spaces, tabs and line breaks are part of this text. */
export function preservesWhitespace(element: Element, inherited: boolean): boolean {
  const mode = (element as HTMLElement).style?.whiteSpace;
  return mode ? mode === "pre" || mode === "pre-wrap" || mode === "break-spaces" : inherited || element.localName === "pre";
}

/** @param cell - One external HTML table cell. @param inherited - Whitespace policy from its row.
 * @returns A literal entry or a gap when a hidden label or unsupported object has no text equivalent. */
export function clipboardEntry(cell: Element, inherited: boolean): string | null {
  let text = "", breakBefore = false, space = false;
  /** @param node - Inert fragment node. @param preserve - Inherited whitespace policy. */
  function visit(node: Node, preserve: boolean): void {
    if (node.nodeType === 3) {
      const raw = node.nodeValue ?? "";
      const part = preserve ? raw : raw.replace(/[\t\r\n\f ]+/gu, " ");
      if (!part) return;
      if (!preserve && part === " ") { space = true; return; }
      if (breakBefore) text += "\n";
      else if (text && !text.endsWith("\n") && (space || !preserve && part.startsWith(" "))) text += " ";
      text += preserve ? part : part.replace(/^ | $/gu, "");
      breakBefore = false;
      space = !preserve && part.endsWith(" ");
      return;
    }
    if (node.nodeType !== 1) return;
    const element = node as Element;
    if (omitted(element)) return;
    if (element.localName === "br") {
      text += "\n";
      breakBefore = space = false;
      return;
    }
    const block = blocks.has(element.localName);
    if (block && text && !text.endsWith("\n")) breakBefore = true;
    const literal = preservesWhitespace(element, preserve);
    for (const child of element.childNodes) visit(child, literal);
    if (block && text && !text.endsWith("\n")) breakBefore = true;
  }
  visit(cell, inherited);
  if (!text && (cell.textContent?.trim() || cell.querySelector("img,svg,canvas,input,select,video,audio,iframe,object"))) return null;
  // Reuse the cell editor's literal escape. The clipboard contributes displayed text, never formula metadata.
  const forceText = cell.getAttribute("data-quirekit-type") === "text" || cell.hasAttribute("x:str")
    || /mso-number-format\s*:\s*["']?\\?@/iu.test(cell.getAttribute("style") ?? "");
  return text && (forceText || /^[=']/u.test(text)) ? "'" + text : text;
}

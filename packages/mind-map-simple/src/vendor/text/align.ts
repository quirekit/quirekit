import type { SimpleTextRect } from "../types";

/**
 * Moves the native input so its first line sits exactly over the hidden canvas text.
 * The vendor floors the input position and uses `line-height: normal`, whose extra
 * leading pushes the glyphs below the canvas text; measuring the laid-out first line
 * keeps the correction exact for every font, zoom and existing vendor transform.
 * @param input - Visible vendor input already placed and filled by the vendor.
 * @param rect - Viewport rectangle of the canvas text group the input covers.
 */
export function alignSimpleInputText(input: HTMLElement, rect: SimpleTextRect): void {
  const range = input.ownerDocument.createRange();
  range.selectNodeContents(input);
  const line = range.getClientRects()[0];
  if (!line || line.height === 0) return;
  const transform = getComputedStyle(input).transform;
  const current = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
  const x = current.m41 + rect.left - line.left, y = current.m42 + rect.top - line.top;
  input.style.transform = `translate(${x}px, ${y}px)`;
}

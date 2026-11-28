import { editorRulerClass } from "./class-names";
import { editorRulerIcons } from "./icons";
import type { EditorRulerAppearance, EditorRulerParagraphSurfaceHandleKind } from "./types";

/**
 * @param appearance - Host icons. @param name - Ruler icon. @returns SVG markup from the host, or the shared ruler icon.
 */
function rulerIcon(appearance: EditorRulerAppearance, name: keyof typeof editorRulerIcons): string {
  return appearance.icon ? appearance.icon(name) ?? "" : editorRulerIcons[name];
}

/** Icons of the three paragraph markers. */
const indentIcons = { "first-line": "rulerFirstLine", start: "rulerStart", end: "rulerEnd" } as const;

/**
 * Creates one margin handle with its resize grip.
 * @param document - Owning document. @param side - Margin side. @param appearance - Host naming and icons.
 * @returns Handle button.
 */
export function createEditorRulerMarginHandle(document: Document, side: "left" | "right", appearance: EditorRulerAppearance): HTMLButtonElement {
  const handle = document.createElement("button"), grip = document.createElement("span");
  handle.type = "button";
  handle.className = `${editorRulerClass("handle", appearance)} ${editorRulerClass(`handle--${side}`, appearance)}`;
  handle.dataset.rulerHandle = side;
  grip.className = editorRulerClass("margin-grip", appearance);
  grip.dataset.rulerMarginGrip = "rulerMarginResize";
  grip.setAttribute("aria-hidden", "true");
  grip.innerHTML = rulerIcon(appearance, "rulerMarginResize");
  handle.append(grip);
  return handle;
}

/**
 * Creates one paragraph-indentation marker.
 * @param document - Owning document. @param kind - Marker semantics. @param appearance - Host naming and icons.
 * @returns Marker button.
 */
export function createEditorRulerIndentHandle(document: Document, kind: EditorRulerParagraphSurfaceHandleKind, appearance: EditorRulerAppearance): HTMLButtonElement {
  const handle = document.createElement("button"), icon = document.createElement("span"), iconName = indentIcons[kind];
  handle.type = "button";
  handle.className = `${editorRulerClass("indent", appearance)} ${editorRulerClass(`indent--${kind}`, appearance)}`;
  handle.dataset.rulerParagraphHandle = kind;
  icon.className = editorRulerClass("indent-icon", appearance);
  icon.dataset.rulerIndentIcon = iconName;
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = rulerIcon(appearance, iconName);
  handle.append(icon);
  return handle;
}

/**
 * Sets the accessible name and tooltip copy of one ruler control.
 * @param control - Ruler button. @param text - Semantic role and value.
 */
export function setEditorRulerControlLabel(control: HTMLElement, text: string): void {
  control.setAttribute("aria-label", text);
  control.dataset.rulerTooltip = text;
  control.removeAttribute("title");
}

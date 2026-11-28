import { readWordCssBullet, readWordCssListStyle, readWordHtmlListType } from "./formats";
import type { WordHtmlCopiedItem, WordHtmlCopiedList } from "../types";

/** One open HTML list while a run of items is nested. */
interface OpenList {
  /** `ol` or `ul` element. */
  readonly element: HTMLElement;
  /** Zero-based level of its items. */
  readonly level: number;
  /** Copied list it belongs to. */
  readonly list: WordHtmlCopiedList;
  /** Last item appended, which holds deeper lists. */
  last: HTMLElement | null;
}

/**
 * Writes the list structure of copied numbered paragraphs.
 *
 * Every item carries Word's `mso-list` reference, which Word reads exactly; runs of sibling body paragraphs also
 * become nested `ol`/`ul` lists with start values and list styles for other applications. Numbered headings keep
 * their element and get Word's ignored marker text instead, as Word itself copies them.
 *
 * @param items - Numbered items in document order.
 */
export function writeWordHtmlListStructure(items: readonly WordHtmlCopiedItem[]): void {
  const runs: WordHtmlCopiedItem[][] = [];
  for (const item of items) {
    item.element.setAttribute("style", appendStyle(item.element.getAttribute("style"),
      `mso-list:${item.list.name} level${item.level + 1} lfo${Number(item.list.name.slice(1)) + 1}`));
    if (item.element.tagName !== "P") { prependMarker(item); continue; }
    const run = runs.at(-1), previous = run?.at(-1);
    if (previous !== undefined && previous.element.tagName === "P" && previous.element.nextElementSibling === item.element) run!.push(item);
    else runs.push([item]);
  }
  for (const run of runs) nestRun(run);
}

/**
 * Replaces one run of sibling paragraphs by nested lists at the run's place.
 * @param run - Adjacent body paragraphs in document order.
 */
function nestRun(run: readonly WordHtmlCopiedItem[]): void {
  const document = run[0]!.element.ownerDocument, place = document.createComment("");
  run[0]!.element.before(place);
  const stack: OpenList[] = [];
  for (const item of run) {
    const tag = item.kind === "ordered" ? "OL" : "UL";
    while (stack.length > 0 && stack.at(-1)!.level > item.level) stack.pop();
    const top = stack.at(-1);
    if (top !== undefined && top.level === item.level && (top.list !== item.list || top.element.tagName !== tag)) stack.pop();
    let open = stack.at(-1);
    if (open === undefined || open.level < item.level) {
      const element = createList(document, item, tag);
      if (open?.last) open.last.append(element);
      else place.before(element);
      open = { element, level: item.level, list: item.list, last: null };
      stack.push(open);
    }
    open.last = toListItem(item);
    open.element.append(open.last);
  }
  place.remove();
}

/**
 * @param document - Owner document.
 * @param item - First item of the new list.
 * @param tag - `OL` or `UL`.
 * @returns Empty list element with its start value and style.
 */
function createList(document: Document, item: WordHtmlCopiedItem, tag: "OL" | "UL"): HTMLElement {
  const element = document.createElement(tag), level = item.list.levels[String(item.level)]!;
  if (tag === "OL") {
    const start = item.list.starts.get(item.level) ?? level.start, type = readWordHtmlListType(level.format);
    const style = readWordCssListStyle(level.format);
    if (start !== 1) element.setAttribute("start", String(start));
    if (type !== undefined) element.setAttribute("type", type);
    if (style !== undefined) element.setAttribute("style", `list-style-type:${style}`);
  } else if (item.kind === "bullet") {
    element.setAttribute("style", `list-style-type:${readWordCssBullet(level.text)}`);
  }
  return element;
}

/**
 * Moves a paragraph's attributes and content into a list item.
 * @param item - Copied paragraph.
 * @returns List item that replaces it.
 */
function toListItem(item: WordHtmlCopiedItem): HTMLElement {
  const element = item.element.ownerDocument.createElement("li");
  for (const attribute of [...item.element.attributes]) element.setAttribute(attribute.name, attribute.value);
  if (item.checked !== null) element.setAttribute("style", appendStyle(element.getAttribute("style"), `list-style-type:"${item.marker} "`));
  element.append(...item.element.childNodes);
  item.element.remove();
  return element;
}

/**
 * Adds the marker text Word writes in front of a numbered paragraph that is not a list item; Word skips it on paste.
 * @param item - Numbered heading or other block.
 */
function prependMarker(item: WordHtmlCopiedItem): void {
  const marker = item.element.ownerDocument.createElement("span");
  marker.setAttribute("style", "mso-list:Ignore");
  marker.textContent = `${item.marker} `;
  item.element.prepend(marker);
}

/** @param style - Existing inline style. @param declaration - Added declaration. @returns Combined style. */
function appendStyle(style: string | null, declaration: string): string {
  const base = style?.trim() ?? "";
  return base === "" ? declaration : `${base.replace(/;?$/u, ";")}${declaration}`;
}

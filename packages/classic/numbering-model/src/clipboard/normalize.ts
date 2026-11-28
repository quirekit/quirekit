import { createWordNumberingInstance, getDefaultWordAbstractNumId } from "../model";
import type { WordNumberingRegistry, WordParagraphNumbering } from "../types";
import type { WordHtmlListNormalization } from "./types";

/**
 * Flattens external HTML lists inside a detached document before schema parsing.
 * @param document - Sanitized, detached HTML document.
 * @param initial - Target editor's canonical registry.
 * @returns Registry and exact DOM paragraph references; no live state is changed.
 */
export function normalizeWordHtmlLists(document: Document, initial: WordNumberingRegistry): WordHtmlListNormalization {
  let registry = initial;
  const paragraphs = new Map<HTMLElement, WordParagraphNumbering>();

  /** @param parent - Detached parent whose list children are normalized. @param depth - Inherited list depth. */
  function normalize(parent: Element, depth: number): void {
    for (const child of [...parent.children]) {
      if (isList(child)) child.replaceWith(flatten(child, depth));
      else normalize(child, depth);
    }
  }

  /** @param list - One HTML list. @param depth - Actual nested depth. @returns Flat content preserving source order. */
  function flatten(list: Element, depth: number): DocumentFragment {
    const ordered = list.tagName === "OL", level = Math.min(8, depth);
    const created = createWordNumberingInstance(registry, getDefaultWordAbstractNumId(ordered ? "ordered" : "bullet"));
    registry = created.registry;
    if (ordered) {
      // HTML nesting has one local decimal counter per list. Keep the entire
      // inherited geometry tuple while replacing only its marker template.
      const base = registry.abstractNums[getDefaultWordAbstractNumId("ordered")]!;
      const id = `${created.numId}-definition`;
      registry = { ...registry, abstractNums: { ...registry.abstractNums, [id]: { ...base, id,
        levels: Object.fromEntries(Object.entries(base.levels).map(([key, value]) => [key, { ...value, text: `%${Number(key) + 1}.` }])) } },
        nums: { ...registry.nums, [created.numId]: { id: created.numId, abstractNumId: id } } };
    }
    const output = document.createDocumentFragment();
    let firstItem = true;
    for (const item of [...list.children]) {
      if (item.tagName !== "LI") continue;
      const startOverride = ordered ? readStart(item.getAttribute("value"))
        ?? (firstItem ? readStart(list.getAttribute("start")) : null) : null;
      const reference: WordParagraphNumbering = { numId: created.numId, level, startOverride, task: null };
      let firstParagraph = true, pending = document.createElement("p");
      /** @param paragraph - Complete item paragraph in source order. */
      function append(paragraph: HTMLElement): void {
        if (firstParagraph) { paragraphs.set(paragraph, reference); firstParagraph = false; }
        output.append(paragraph);
      }
      /** @param force - Whether an empty item still requires its numbered paragraph. */
      function flush(force = false): void {
        if (!pending.hasChildNodes() && !force) return;
        append(pending); pending = document.createElement("p");
      }
      for (const node of [...item.childNodes]) {
        if (node.nodeType === 1 && isList(node as Element)) {
          flush(firstParagraph);
          output.append(flatten(node as Element, depth + 1));
        } else if (node.nodeType === 1 && (node as Element).tagName === "P") {
          flush(); normalize(node as Element, depth + 1); append(node as HTMLElement);
        } else {
          pending.append(node);
        }
      }
      flush(firstParagraph);
      firstItem = false;
    }
    return output;
  }
  normalize(document.body, 0);
  return { registry, paragraphs };
}

/** @param element - Candidate detached element. @returns Whether it is a semantic HTML list. */
function isList(element: Element): boolean { return element.tagName === "UL" || element.tagName === "OL"; }

/** @param value - Optional explicit HTML counter. @returns Nonnegative exact start, or null when invalid. */
function readStart(value: string | null): number | null {
  if (value === null || !/^\d+$/u.test(value.trim())) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

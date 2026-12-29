import type { Item } from "../types";

export const boardFont = '"Avenir Next", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
const families: Record<number, string> = {
  1: '"QuireBoard Virgil", Virgil, Xiaolai, "Xiaolai SC", "Kaiti SC", KaiTi, "Segoe Print", "Bradley Hand", cursive',
  2: boardFont,
  3: '"QuireBoard Cascadia", Cascadia, "Cascadia Code", Menlo, Consolas, monospace',
  4: '"Xiaolai SC", "Kaiti SC", KaiTi, cursive',
  5: '"QuireBoard Excalifont", Excalifont, Xiaolai, "Xiaolai SC", "Kaiti SC", KaiTi, "Comic Sans MS", "Bradley Hand", cursive',
  6: '"QuireBoard Nunito", Nunito, "Arial Rounded MT Bold", sans-serif',
  7: '"QuireBoard Lilita One", "Lilita One", Impact, fantasy',
  8: '"QuireBoard Comic Shanns", "Comic Shanns", "Comic Sans MS", cursive',
  9: '"Liberation Sans", Arial, sans-serif',
  10: '"QuireBoard Assistant", Assistant, "Noto Sans SC", "PingFang SC", sans-serif'
};

/** @param label - Native text. @returns Local font stack. Never requests a font from the network. */
export function textFont(label: Item): string {
  const family = label.fontFamily;
  // Provider-qualified family names resolve locally. Never turn document input into a URL or CSS rule.
  if (typeof family === "string") {
    const name = /^(?:[\w.-]+:)?([\p{L}][\p{L}\p{N} ._-]{0,79})$/u.exec(family)?.[1];
    if (name) {
      const pack = Object.values(families).find(stack => stack.startsWith('"QuireBoard ' + name + '"'));
      if (pack) return pack;
      return '"' + name + '", ' + boardFont;
    }
  }
  return families[Number(family)] ?? boardFont;
}

let measurement: CanvasRenderingContext2D | null | undefined;

/** @param label - Current text properties. @param size - Em size in scene units. @returns Glyph advances for browser layout with a deterministic headless fallback. */
export function advances(label: Item, size: number): (value: string) => number {
  if (typeof document !== "undefined") measurement ??= document.createElement("canvas").getContext("2d");
  const ctx = measurement;
  if (ctx) ctx.font = "500 " + size + "px " + textFont(label);
  const cache = new Map<string, number>();
  return (value) => {
    const previous = cache.get(value);
    if (previous !== undefined) return previous;
    const width =
      ctx?.measureText(value).width ??
      size * (value.charCodeAt(0) > 255 ? 1 : /[ ilt,.]/u.test(value) ? 0.32 : /[MW@]/u.test(value) ? 0.9 : 0.59);
    cache.set(value, width);
    return width;
  };
}

/** @param owner - Snapshot document. @param elements - Native labels to be painted.
 * @returns Completion of any local subset loads needed for this snapshot.
 */
export async function prepareFonts(owner: Document, elements: readonly Item[]): Promise<void> {
  if (!owner.fonts?.load) return;
  const requests = new Map<string, string[]>();
  for (const element of elements) {
    if (element.type !== "text" || element.isDeleted || !element.text) continue;
    const stack = textFont(element);
    const local = /^"QuireBoard [^"]+"/.exec(stack)?.[0];
    if (!local) continue;
    const words = requests.get(local) ?? [];
    words.push(String(element.text));
    requests.set(local, words);
  }
  // A missing subset must retain the same fallback as the live surface.
  await Promise.allSettled([...requests].map(([family, words]) => owner.fonts.load("500 20px " + family, words.join(""))));
}

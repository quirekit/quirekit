import type { SimpleSvgGroup } from "./types";

const installed = new WeakSet<object>();
/**
 * Avoids the bounding-box read svg.js makes for every translation, whose pivot cancels out.
 * The method lives on the vendor's shared element prototype, which only a created element can reach.
 * @param group - Any vendor SVG element.
 */
export function installSimpleTranslation(group: SimpleSvgGroup | undefined): void {
  let prototype: object | null = group ?? null;
  while (prototype && !Object.hasOwn(prototype, "translate")) prototype = Object.getPrototypeOf(prototype) as object | null;
  if (!prototype || prototype === group || installed.has(prototype)) return;
  installed.add(prototype);
  /** @param x - Relative horizontal delta. @param y - Relative vertical delta. @returns The same element with the original svg.js matrix composition. */
  (prototype as SimpleSvgGroup).translate = function translate(this: SimpleSvgGroup, x: number, y: number): SimpleSvgGroup {
    // A numeric origin keeps svg.js from measuring an implicit center. The
    // original matrix, including transient drag transforms, remains authoritative.
    return this.transform({ translate: [x, y], origin: [0, 0] }, true);
  };
}

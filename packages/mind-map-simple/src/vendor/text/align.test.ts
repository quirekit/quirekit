import { afterEach, describe, expect, it, vi } from "vitest";
import { alignSimpleInputText } from "./align";

/** Minimal translation-only matrix for the transforms this module writes. */
class Matrix {
  /** Horizontal translation. */ m41 = 0;
  /** Vertical translation. */ m42 = 0;
  /** @param value - CSS transform from the stub, or none. */
  constructor(value?: string) {
    const match = value?.match(/matrix\(1, 0, 0, 1, (-?[\d.]+), (-?[\d.]+)\)/);
    if (match) { this.m41 = Number(match[1]); this.m42 = Number(match[2]); }
  }
}

/**
 * @param line - Laid-out first line rectangle inside the input.
 * @param transform - Computed transform the vendor left on the input.
 * @returns Input fixture recording its inline style.
 */
function input(line: { left: number; top: number; height: number }, transform = "none"): HTMLElement {
  vi.stubGlobal("DOMMatrixReadOnly", Matrix);
  vi.stubGlobal("getComputedStyle", () => ({ transform }));
  const range = { selectNodeContents() {}, getClientRects: () => [line] };
  return { ownerDocument: { createRange: () => range }, style: { transform: "" } } as unknown as HTMLElement;
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("native input alignment", () => {
  it("lifts the input by the leading line-height normal adds below the canvas text", () => {
    const element = input({ left: 948, top: 702.5, height: 17.5 });
    alignSimpleInputText(element, { left: 948.5, top: 701.25 });
    expect(element.style.transform).toBe("translate(0.5px, -1.25px)");
  });
  it("composes with the vendor multi-line offset instead of replacing it", () => {
    const element = input({ left: 100, top: 54, height: 18 }, "matrix(1, 0, 0, 1, 0, 1.5)");
    alignSimpleInputText(element, { left: 100, top: 52 });
    expect(element.style.transform).toBe("translate(0px, -0.5px)");
  });
  it("leaves an input without laid-out text untouched", () => {
    const element = input({ left: 0, top: 0, height: 0 });
    alignSimpleInputText(element, { left: 10, top: 10 });
    expect(element.style.transform).toBe("");
  });
});

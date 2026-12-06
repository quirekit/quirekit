import { describe, expect, it, vi } from "vitest";
import { tryCreateClassicEditorDetachedCanvasTextMeasurer } from "./measurement";

describe("Classic detached export text measurement", () => {
  it("uses font boxes instead of content-dependent ink bounds", () => {
    const fonts: string[] = [];
    const measureText = vi.fn(() => {
      fonts.push(context.font);
      return { width: 42, actualBoundingBoxAscent: 9, actualBoundingBoxDescent: 3, fontBoundingBoxAscent: 14, fontBoundingBoxDescent: 4 };
    });
    // Bold text without a loaded bold face draws a probe to size the synthesized bold.
    const context = { font: "", measureText, fillText: vi.fn(), strokeText: vi.fn() };
    const ownerDocument = createDocumentShape(context);
    const measurer = tryCreateClassicEditorDetachedCanvasTextMeasurer(
      ownerDocument
    );

    expect(measurer?.measureText("Quire", "600 12px Test Sans")).toEqual({
      width: 42,
      ascent: 14,
      descent: 4
    });
    expect(measureText).toHaveBeenNthCalledWith(1, "Quire");
    expect(fonts[0]).toBe("600 12px Test Sans");
  });

  it("returns undefined without a browser document or Canvas 2D context", () => {
    expect(tryCreateClassicEditorDetachedCanvasTextMeasurer(undefined))
      .toBeUndefined();
    expect(tryCreateClassicEditorDetachedCanvasTextMeasurer(
      createDocumentShape(null)
    )).toBeUndefined();
  });
});

/**
 * Creates a minimal Document whose detached canvas returns one test context.
 *
 * @param context - Context returned by the canvas fixture.
 * @returns Document-compatible detached-canvas fixture.
 */
function createDocumentShape(
  context: { font: string; measureText: (text: string) => object } | null
): Document {
  return {
    createElement() {
      return {
        getContext() {
          return context;
        }
      };
    }
  } as unknown as Document;
}

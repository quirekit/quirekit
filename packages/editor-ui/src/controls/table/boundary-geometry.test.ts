import { describe, expect, it } from "vitest";
import type { QuireMountedTableChromeAnchor, QuireMountedTableChromeFragment } from "@quirekit/core";
import { createEditorUITableInsertionStyle } from "./boundary-geometry";

const fragment = { tableRect: { left: 100, top: 50, right: 400, bottom: 130 } } as QuireMountedTableChromeFragment;
const anchor = (kind: "insert-row" | "insert-column") =>
  ({ kind, rect: { left: 200, top: 70, right: 200, bottom: 70, width: 0, height: 0 } }) as unknown as QuireMountedTableChromeAnchor;

describe("table insertion button", () => {
  it("sits beyond the row rail, which spans 13 to 3 left of the table", () => {
    const left = Number.parseFloat(String(createEditorUITableInsertionStyle(anchor("insert-row"), fragment).left));
    expect(left + 16).toBeLessThanOrEqual(100 - 13);
  });

  it("sits beyond the column rail, which spans 13 to 3 above the table", () => {
    const top = Number.parseFloat(String(createEditorUITableInsertionStyle(anchor("insert-column"), fragment).top));
    expect(top + 16).toBeLessThanOrEqual(50 - 13);
  });
});

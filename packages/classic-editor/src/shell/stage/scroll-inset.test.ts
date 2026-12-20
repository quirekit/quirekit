import { expect, it } from "vitest";
import { createClassicEditorScrollInset } from "./scroll-inset";

it("keeps the caret out of the strip of marks only while there is one", () => {
  const dataset: Record<string, string> = {};
  const inset = createClassicEditorScrollInset({ dataset } as unknown as HTMLElement, { top: 1, right: 20, bottom: 3, left: 4 });
  expect({ ...inset }).toEqual({ top: 1, right: 20, bottom: 3, left: 4 });
  dataset.companionStrip = "";
  expect(inset.right).toBe(48);
});

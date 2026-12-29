import { expect, it } from "vitest";
import { nativeBrush, resolveKit } from "./preset";
import { brushes } from "../model/brush";

it("keeps document brush IDs independent of installed creation tools", () => {
  const kit = resolveKit();
  expect(brushes).toHaveLength(14);
  expect([...kit.inks.keys()]).toEqual(["pen", "brush", "marker", "highlighter", "pencil"]);
  // @ts-expect-error An imported brush ID is not necessarily available for creation.
  expect(() => nativeBrush("inkWash")).toThrow();
  kit.registry.destroy();
});

import { expect, it } from "vitest";
import { nativeBrush, resolveKit, StarterKit } from "./preset";
import { brushes } from "../model/brush";

it("keeps document brush IDs independent of installed creation tools", () => {
  const kit = resolveKit([StarterKit]);
  expect(brushes).toHaveLength(14);
  expect([...kit.inks.keys()]).toEqual(["pen", "brush", "marker", "highlighter", "pencil"]);
  // @ts-expect-error An imported brush ID is not necessarily available for creation.
  expect(() => nativeBrush("inkWash")).toThrow();
  kit.registry.destroy();
});

it("provides all 14 brushes without credentials or an implicit collaboration session", () => {
  const kit = resolveKit();
  expect([...kit.inks.keys()]).toEqual(brushes);
  expect(kit.registry.addInkRenderers.size).toBe(9);
  expect(kit.registry.addServices.size).toBe(0);
  kit.registry.destroy();
});

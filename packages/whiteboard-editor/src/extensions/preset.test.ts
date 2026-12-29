import { expect, it } from "vitest";
import { resolveKit } from "../board/extensions/preset";
import { whiteboardExtensions } from "./preset";

it("installs the complete open preset without an evaluation notice or a license provider", () => {
  const kit = resolveKit(whiteboardExtensions);
  expect(kit.inks.size).toBe(14);
  expect([...kit.registry.addServices.keys()].sort()).toEqual(["collaboration", "conversion", "workshop"]);
  expect(kit.services.collaboration?.join).toBeTypeOf("function");
  expect(kit.services.workshop?.open).toBeTypeOf("function");
  expect(kit.services.conversion?.rows("name,value\nA,1\nB,2")).toBe(2);
  kit.registry.destroy();
});

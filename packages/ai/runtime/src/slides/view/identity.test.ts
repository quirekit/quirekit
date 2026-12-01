import { expect, it } from "vitest";
import { createQuireAiSlidesIdentity } from "./view";

it("names the slides it has not seen yet by the ids they will get", () => {
  const identity = createQuireAiSlidesIdentity();
  identity.slide("a");
  identity.slide("b");
  expect(identity.upcoming("s3")).toBe(0);
  expect(identity.upcoming("s5")).toBe(2);
  expect(identity.upcoming("s2")).toBeUndefined();
  expect(identity.upcoming("b3")).toBeUndefined();
  identity.slide("c");
  expect(identity.resolve("s3")).toEqual({ slide: "c", shape: null });
});

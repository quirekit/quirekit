// @vitest-environment happy-dom
import { createTheme } from "@quirekit/ui";
import { expect, it } from "vitest";
import { ownBlockTheme, readBlockTheme } from "./theme";

it("resolves the live theme of the nearest workspace and releases only its own registration", () => {
  const outer = document.createElement("div");
  outer.dataset.qkScheme = "dark";
  const inner = outer.appendChild(document.createElement("div"));
  const editor = inner.appendChild(document.createElement("div"));
  const light = createTheme({ scheme: "light" });
  const dark = createTheme({ scheme: "dark" });
  let active = light;
  const releaseOuter = ownBlockTheme(outer, () => active);
  expect(readBlockTheme(editor)).toBe(light);
  active = dark;
  expect(readBlockTheme(editor)).toBe(dark);
  const releasePrevious = ownBlockTheme(inner, () => dark);
  const releaseInner = ownBlockTheme(inner, () => light);
  releasePrevious();
  expect(readBlockTheme(editor)).toBe(light);
  releaseInner();
  expect(readBlockTheme(editor)).toBe(dark);
  releaseOuter();
  expect(readBlockTheme(editor).scheme).toBe("dark");
  expect(readBlockTheme(editor)).not.toBe(dark);
});

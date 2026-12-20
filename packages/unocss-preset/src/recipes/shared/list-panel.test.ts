import { expect, it } from "vitest";
import { layoutStaticCss } from "./layout";

it("lets only the list of a list panel shrink, within the height the popover has", () => {
  expect(layoutStaticCss).toMatch(/\.qk-layout-list-panel \{[^}]*max-height: calc\(min\([^}]*--available-height/u);
  expect(layoutStaticCss).toContain(".qk-layout-list-panel > * { flex: none; }");
  expect(layoutStaticCss).toMatch(/\.qk-layout-list-panel > \.qk-preset-gallery \{[^}]*flex: 0 1 auto/u);
});

import { createGenerator } from "@unocss/core";
import { presetWind3, type Theme } from "@unocss/preset-wind3";
import { expect, it } from "vitest";
import { quireKitUnoTheme } from "../theme/bridge";
import { editBarShortcuts } from "./edit-bar";

it("keeps every panel at four touch rows, or three on a short viewport", async () => {
  const generator = await createGenerator({ presets: [presetWind3()], theme: quireKitUnoTheme as Theme, shortcuts: editBarShortcuts });
  const { css } = await generator.generate("qk-edit-bar qk-edit-bar__bar qk-edit-bar__panel");
  expect(css).toContain("--qk-edit-bar-rows:4");
  expect(css).toContain("--qk-edit-bar-row-size:var(--qk-control-large)");
  expect(css).toContain("height:calc(var(--qk-edit-bar-rows) * var(--qk-edit-bar-row-size) + (var(--qk-edit-bar-rows) - 1) * var(--qk-edit-bar-row-gap) + 2 * var(--qk-space-surface-compact))");
  expect(css).toMatch(/\.qk-edit-bar__panel \.qk-toolbar\{[^}]*--qk-toolbar-item-height:var\(--qk-control-comfortable\)/u);
  expect(css).toMatch(/\.qk-edit-bar__panel \.qk-toolbar__split-disclosure\[data-qk-toolbar-item\]\{min-width:var\(--qk-toolbar-split-disclosure-width\) !important/u);
  expect(css).toMatch(/@media ?\(max-height:559px\)\{\s*\.qk-edit-bar__panel\{--qk-edit-bar-rows:3;\}/u);
  expect(css).toMatch(/\.qk-edit-bar__bar>\.qk-toolbar\{[^}]*--qk-toolbar-item-height:var\(--qk-control-comfortable\)/u);
  expect(css).toMatch(/\.qk-edit-bar__bar>\.qk-toolbar\{[^}]*justify-content:space-between/u);
  expect(css).toContain("padding-bottom:env(safe-area-inset-bottom,0px)");
  expect(css).toMatch(/\.qk-edit-bar__panel \.qk-toolbar__content--rows\{[^}]*flex-wrap:wrap !important/u);
  expect(css).toMatch(/\.qk-edit-bar__panel \.qk-toolbar__content--rows\{[^}]*justify-content:space-between !important/u);
  expect(css).toMatch(/\.qk-edit-bar__panel \.qk-toolbar__content--rows::after\{[^}]*flex:1 1 auto/u);
  expect(css).toMatch(/\.qk-edit-bar__panel \.qk-toolbar__group,\s*\.qk-edit-bar__panel \.qk-toolbar__row\{display:contents !important/u);
});

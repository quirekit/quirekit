import { createGenerator } from "@unocss/core";
import { expect, it } from "vitest";
import { defineQuireKitUnoConfig } from "../../../preset/config";
import { collectQuireCssRulesByPrelude } from "../../../../test-support/css-rules";

it("suppresses native tap paint on controls and detached options without changing host buttons", async () => {
  const generator = await createGenerator(defineQuireKitUnoConfig());
  const { css } = await generator.generate("");
  for (const name of [
    "select__trigger", "select__item", "combobox__control", "combobox__item",
    "menu__item", "listbox__item", "action-sheet__action", "color-picker__trigger"
  ]) {
    const rules = collectQuireCssRulesByPrelude(css, [".qk-" + name]);
    expect(rules, name).toMatch(/-webkit-tap-highlight-color:\s*transparent/);
  }
  expect(css).not.toMatch(/(?:^|})\s*(?:button|\*|body)\s*\{[^}]*-webkit-tap-highlight-color/);
});

import { createGenerator } from "@unocss/core";
import { describe, expect, it } from "vitest";
import { defineQuireKitUnoConfig } from "../preset/config";

const generator = await createGenerator(defineQuireKitUnoConfig());

/** @param name - Recipe class. @returns Only this class's generated rules. */
async function rules(name: string): Promise<string> {
  const { css } = await generator.generate(name, { preflights: false, safelist: false, minify: true });
  return css;
}

describe("pointer cursors", () => {
  it.each(["qk-input", "qk-combobox__control", "qk-tags-input__control", "qk-date-input__control", "qk-time-input__control"])(
    "shows the text cursor over the whole frame of %s", async name => {
      expect(await rules(name)).toContain("cursor:text");
    });

  it.each([
    "qk-input--disabled", "qk-combobox__control", "qk-tags-input__item-preview", "qk-date-input__control", "qk-action-sheet__action",
    "qk-command-palette__item", "qk-navigation-menu__trigger", "qk-sources__link", "qk-selection-handles__grip"
  ])("marks an unavailable %s as not allowed", async name => {
    const css = await rules(name);
    expect(css).toContain("cursor:not-allowed");
    expect(css).not.toMatch(/(disabled|aria-disabled)[^{]*\{[^}]*cursor:default/u);
  });

  it("marks every cell of a disabled calendar, whose days carry no state of their own", async () => {
    const css = await rules("qk-calendar");
    expect(css).toContain(".qk-calendar[data-disabled]{cursor:not-allowed;}");
    expect(css).toMatch(/\[data-disabled\] \.qk-calendar__button\{pointer-events:none/u);
  });

  it.each(["qk-color-picker__slider-thumb", "qk-floating-panel__header"])("grabs %s while it is dragged", async name => {
    const css = await rules(name);
    expect(css).toContain("cursor:grab;");
    expect(css).toMatch(/:active\{[^}]*cursor:grabbing/u);
  });
});

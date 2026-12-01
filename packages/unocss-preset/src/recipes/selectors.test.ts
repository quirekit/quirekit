import { createGenerator } from "@unocss/core";
import { describe, expect, it } from "vitest";
import { defineQuireKitUnoConfig } from "../preset/config";

describe("recipe selectors", () => {
  it("keeps the double underscore of element classes inside arbitrary variants", async () => {
    const generator = await createGenerator(defineQuireKitUnoConfig());
    const result = await generator.generate("", { preflights: true });
    // An unescaped `__` inside `[&...]` turns into a space and leaves a selector that matches nothing, such as `.qk-toolbar _row`.
    const broken = result.css.match(/\.qk-[a-z0-9-]+ _[a-z]/g) ?? [];
    expect(broken).toEqual([]);
    expect(result.css).toContain(".qk-toolbar--wrap .qk-toolbar__row");
    expect(result.css).toContain(".qk-table__row--selectable>.qk-table__cell");
  });

  it("keeps a candidate's name whole while its description truncates", async () => {
    const generator = await createGenerator(defineQuireKitUnoConfig());
    const result = await generator.generate("", { preflights: true });
    expect(result.css).toMatch(/\.qk-candidate-list__label\{[^}]*flex-shrink:0/);
  });
});

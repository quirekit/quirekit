import { createGenerator } from "@unocss/core";
import { describe, expect, it } from "vitest";
import { defineQuireKitUnoConfig } from "../preset/config";

const generator = await createGenerator(defineQuireKitUnoConfig());

describe("actions inside a field", () => {
  it("never paint a background or border, in any state or field", async () => {
    const { css } = await generator.generate("qk-field-action qk-combobox__clear-trigger qk-tags-input__delete qk-tags-input__clear",
      { preflights: false, safelist: false });
    expect(css).toContain("cursor:pointer");
    expect(css).toMatch(/\.qk-field-action[^{]*:hover[^{]*\{color:/u);
    expect([...css.matchAll(/background-color:([^;]+)/gu)].map(match => match[1])).toEqual(["transparent"]);
    expect(css).toContain("border-width:0px");
  });

  it("keeps room for a clear mark before it appears and shortens the text there", async () => {
    const { css } = await generator.generate("", { preflights: true });
    expect(css).toContain(".qk-input__field:not(:focus){text-overflow:ellipsis}");
    expect(css).toContain(".qk-tags-input__control[data-clearable]");
    expect(css).toContain(".qk-hierarchy-picker__control[data-clearable]");
  });
});

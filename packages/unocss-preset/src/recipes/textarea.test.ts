import { describe, expect, it } from "vitest";
import { textareaRecipeCatalog, textareaShortcuts } from "./textarea";

describe("textarea recipe", () => {
  it("publishes every runtime anatomy class and non-overlapping count space", () => {
    const shortcutNames = textareaShortcuts.map(([name]) => name);

    expect(shortcutNames).toEqual(expect.arrayContaining([...textareaRecipeCatalog]));
    expect(shortcutNames).toContain("qk-textarea__field--resize-none");
    expect(shortcutNames).toContain("qk-textarea__field--counted");
    expect(shortcutNames).toContain("qk-textarea--embedded");
    const field = JSON.stringify(textareaShortcuts.find(([name]) => name === "qk-textarea__field"));
    expect(field).toContain("calc(1lh +");
    expect(field.match(/--qk-textarea-end-inset/g)).toHaveLength(2);
    expect(JSON.stringify(textareaShortcuts)).toContain('"--qk-textarea-end-inset":"1.5rem"');
    expect(JSON.stringify(textareaShortcuts)).toContain("resize-y");
  });
});

import { createGenerator } from "@unocss/core";
import { describe, expect, it } from "vitest";
import { defineQuireKitUnoConfig } from "../../preset/config";

describe("TaskPanel and ActionDirectory recipes", () => {
  it("ship their layout with the preset, so hosts using built components need no component stylesheet", async () => {
    const generator = await createGenerator(defineQuireKitUnoConfig());
    const { css } = await generator.generate("", { preflights: true });
    expect(css).toMatch(/\.qk-task-panel__header \{[^}]*display: flex;[^}]*align-items: center;/u);
    expect(css).toMatch(/\.qk-task-panel__body \{[^}]*overflow: auto;/u);
    expect(css).toMatch(/\.qk-action-directory__actions--grid \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/u);
    expect(css).toMatch(/\.qk-action-directory__search-label \{[^}]*clip-path: inset\(50%\);/u);
  });
});

import { createGenerator } from "@unocss/core";
import { describe, expect, it } from "vitest";
import { defineQuireKitUnoConfig } from "../../preset/config";

describe("BlockHandle recipe", () => {
  it("ships the chip appearance and centred marks with the preset, so hosts need no component stylesheet", async () => {
    const generator = await createGenerator(defineQuireKitUnoConfig());
    const { css } = await generator.generate("", { preflights: true });
    expect(css).toMatch(/\.qk-block-handle__content \{[^}]*display: flex;[^}]*align-items: center;/u);
    expect(css).toMatch(/\.qk-block-handle__type \{[^}]*display: inline-flex;[^}]*align-items: center;/u);
    expect(css).toMatch(/\.qk-button\.qk-block-handle \{[^}]*cursor: grab;[^}]*border-color: var\(--qk-color-border-subtle\);/u);
  });
});

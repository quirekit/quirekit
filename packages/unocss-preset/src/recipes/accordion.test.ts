import { createGenerator } from "@unocss/core";
import presetWind3 from "@unocss/preset-wind3";
import { describe, expect, it } from "vitest";
import { defineQuireKitUnoConfig } from "../preset/config";
import {
  accordionRecipeCatalog,
  accordionShortcuts
} from "./accordion";

describe("Accordion recipe", () => {
  it("compiles every public anatomy class", async () => {
    const generator = await createGenerator({
      presets: [presetWind3()],
      shortcuts: accordionShortcuts
    });
    const result = await generator.generate(accordionRecipeCatalog.join(" "));

    for (const className of accordionRecipeCatalog) {
      expect(result.css).toContain(`.${className}`);
    }
  });

  it("keeps focus feedback inside the physical trigger", async () => {
    const generator = await createGenerator({
      presets: [presetWind3()],
      shortcuts: accordionShortcuts
    });
    const result = await generator.generate("qk-accordion__trigger");

    expect(result.css).not.toContain("inset 0 0 0 2px");
    expect(JSON.stringify(accordionShortcuts)).toContain("data-[focus-visible]:bg-qk-surface-hover");
    expect(result.css).toContain("cursor:pointer");
    expect(result.css).toContain("cursor:not-allowed");
  });

  it("aligns the expanded text with the trigger and keeps it close to the heading", async () => {
    const generator = await createGenerator(defineQuireKitUnoConfig());
    const result = await generator.generate("qk-accordion__content-inner", { preflights: true });
    const rule = result.css.match(/\.qk-accordion__content-inner(?:,[^{]+)?\{([^}]+)\}/)?.[1];

    expect(rule).toContain("padding-left:var(--qk-space-surface-compact)");
    expect(rule).toContain("padding-right:var(--qk-space-surface-compact)");
    expect(rule).toContain("padding-top:var(--qk-space-inline)");
    expect(rule).toContain("padding-bottom:0.5rem");
  });
});

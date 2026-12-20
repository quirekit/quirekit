import { createGenerator } from "@unocss/core";
import { defineQuireKitUnoConfig } from "../preset/config";
import { describe, expect, it } from "vitest";
import { controlEdge } from "./control/contrast";
import { switchRecipeCatalog, switchShortcuts } from "./switch";

describe("Switch recipe", () => {
  it("uses the shared neutral control tone until the idle track is hovered", async () => {
    const generator = await createGenerator(defineQuireKitUnoConfig({ defaultTokens: false }));
    const { css } = await generator.generate("qk-switch__control", { preflights: false, safelist: false });
    expect(css).toContain("background-color:" + controlEdge);
    expect(css).toMatch(/\.qk-switch__control\[data-hover\]\{[^}]*background-color:var\(--qk-color-border-strong\)/);
    expect(css).toMatch(/\.qk-switch__control\[data-disabled\]\{[^}]*background-color:var\(--qk-color-border-default\)/);
  });

  it("insets a borderless thumb inside the track and mirrors its travel in RTL", async () => {
    expect(switchRecipeCatalog).toContain("qk-switch__control--md");
    expect(switchRecipeCatalog).toContain("qk-switch__thumb--sm");
    const css = switchShortcuts.flatMap(shortcut => shortcut).join(" ");
    expect(css).toContain("relative inline-flex");
    expect(css).toContain("items-center");
    expect(css).toContain("border-transparent p-px");
    const generator = await createGenerator(defineQuireKitUnoConfig({ defaultTokens: false }));
    const result = await generator.generate("qk-switch__thumb", { preflights: false, safelist: false });
    expect(result.css).not.toContain("border-color:");
    expect(result.css).toContain("var(--qk-color-text-on-accent)");
    expect(css).toContain("data-[state=checked]:translate-x-3");
    expect(result.css).not.toContain("margin-inline-start:");
    expect(css).toContain("[&[dir=rtl][data-state=checked]]:-translate-x-[14px]");
    expect(css).toContain("[&[dir=rtl][data-state=checked]]:-translate-x-3");
    expect(css).toContain("shadow-qk-raised");
    expect(css).toContain("data-[disabled]:shadow-none");
    expect(css).not.toContain("outline-qk-text-tertiary");
  });
});

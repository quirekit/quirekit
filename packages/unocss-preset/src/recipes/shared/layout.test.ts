import { createGenerator } from "@unocss/core";
import { expect, it } from "vitest";
import { generateQuireKitCss } from "../../output";
import { defineQuireKitUnoConfig } from "../../preset";

/**
 * Report only the relevant rule when a distributed control loses its geometry.
 * @param css - Generated styles with insignificant whitespace removed.
 * @param name - Class name without the leading dot.
 * @returns All declarations for the exact class across the generated layers.
 */
function declarations(css: string, name: string): string {
  return css.split(`.${name}{`).slice(1).map(rule => rule.split("}")[0]).join(";");
}

it("ships the same layouts and control geometry with no host scans or product skins", async () => {
  const generator = await createGenerator(defineQuireKitUnoConfig());
  const generated = await generator.generate("");
  expect(generated.layers.indexOf("qk-layout")).toBeGreaterThan(generated.layers.indexOf("qk-recipes"));
  expect(generated.layers.indexOf("qk-layout")).toBeLessThan(generated.layers.indexOf("qk-preferences"));
  for (const output of [generated.css, await generateQuireKitCss()]) {
    const css = output.replace(/\s+/gu, "");
    expect(declarations(css, "qk-layout-row")).toContain("align-items:center");
    expect(declarations(css, "qk-layout-form")).toContain("gap:var(--qk-space-surface-compact)");
    expect(declarations(css, "qk-layout-pair")).toContain("repeat(2,minmax(0,1fr))");
    expect(declarations(css, 'qk-tabs__content[data-padding="none"]')).toContain("padding:0");
    expect(declarations(css, "qk-layout-relative")).toContain("position:relative");
    expect(declarations(css, "qk-scroll-area__content[data-horizontal]")).toContain("min-width:fit-content");
    expect(declarations(css, "qk-image[data-sized-width]")).toContain("min-width:0");
    expect(declarations(css, "qk-image[data-sized-height]")).toContain("min-height:0");
    const intrinsic = ":not([data-sized-width]):not([data-sized-height])";
    expect(declarations(css, "qk-image[data-state=error]" + intrinsic + ">.qk-image__media")).toContain("position:absolute");
    expect(declarations(css, "qk-image" + intrinsic + ">.qk-image__error")).toContain("position:static");
    expect(declarations(css, "qk-image" + intrinsic + ">.qk-image__error>.qk-button--md")).toContain("white-space:normal");
    expect(declarations(css, "qk-preset-gallery[data-reserve-columns]")).toContain("--qk-preset-gallery-repeat:auto-fill");
    expect(declarations(css, "qk-fieldset__content")).toContain("align-items:start");
    expect(declarations(css, "qk-layout-note")).toContain("color:var(--qk-color-text-secondary)");
    expect(declarations(css, "qk-notice-overlay")).toContain("pointer-events:none");
    expect(declarations(css, "qk-notice-overlay__badge")).toContain("pointer-events:auto");
    expect(declarations(css, "qk-scroll-area__viewport")).toContain("overflow:auto");
    expect(declarations(css, "qk-scroll-area__scrollbar--vertical")).toContain("inset-inline-end:0");
    expect(declarations(css, "qk-select__trigger")).toContain("width:100%");
    expect(declarations(css, "qk-tooltip__positioner")).toContain("pointer-events:none");
    expect(declarations(css, "qk-color-picker__transparency-grid")).toContain("left:-7px!important");
    expect(declarations(css, "qk-color-picker__transparency-grid")).toContain("width:calc(100%+14px)!important");
    expect(declarations(css, "qk-image-preview__scale")).toContain("text-decoration:none");
    expect(css.match(/\.(?:qe-validation|pptx-qr|ofd-ruby|qk-classic-)/u)).toBeNull();
  }
});

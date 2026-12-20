import { createGenerator } from "@unocss/core";
import { presetWind3, type Theme } from "@unocss/preset-wind3";
import { expect, it } from "vitest";
import { quireKitUnoTheme } from "../theme/bridge";
import { segmentedRecipeCatalog, segmentedShortcuts } from "./segmented";

it("raises only the moving selection, independently of keyboard focus", async () => {
  const generator = await createGenerator({
    presets: [presetWind3()],
    theme: quireKitUnoTheme as Theme,
    shortcuts: segmentedShortcuts
  });
  const face = await generator.generate("qk-segmented__indicator");
  const track = await generator.generate("qk-segmented qk-segmented__item");
  expect(face.css).toContain("var(--qk-elevation-raised)");
  expect(track.css).not.toContain("var(--qk-elevation-raised)");
});

it("keeps the track flat and offers rounded and pill shapes only", async () => {
  const generator = await createGenerator({
    presets: [presetWind3()],
    theme: quireKitUnoTheme as Theme,
    shortcuts: segmentedShortcuts
  });
  const track = await generator.generate("qk-segmented qk-segmented--md");
  expect(track.css).not.toMatch(/box-shadow|border-width|border-color/);
  expect(segmentedRecipeCatalog.filter(name => /--(square|pill|rounded)$/.test(name))).toEqual(["qk-segmented--pill"]);
});

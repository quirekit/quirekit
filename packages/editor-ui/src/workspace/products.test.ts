import { describe, expect, it } from "vitest";
import { officeTheme, themeInScheme } from "./products";

describe("themeInScheme", () => {
  it("keeps the brand color and profile when the scheme changes", () => {
    const light = officeTheme("pptx"), dark = themeInScheme(light, "dark");
    expect(dark.scheme).toBe("dark");
    expect(dark.profile).toBe(light.profile);
    expect(dark.sources.primary).toBe(light.sources.primary);
    expect(dark.color.surface.page).not.toBe(light.color.surface.page);
  });

  it("returns the same theme when nothing changes", () => {
    const theme = officeTheme("sheet");
    expect(themeInScheme(theme, undefined)).toBe(theme);
    expect(themeInScheme(theme, "light")).toBe(theme);
  });
});

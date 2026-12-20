import { createTheme, createThemeCssVariables } from "../../theme";

/**
 * Isolates code colors without resetting inherited typography or density tokens.
 * @param scheme - Explicit scheme for this source surface.
 * @returns Default-theme color variables for the requested scheme.
 */
function colors(scheme: "light" | "dark"): Readonly<Record<string, string>> {
  return Object.freeze(Object.fromEntries(
    Object.entries(createThemeCssVariables(createTheme({ scheme })))
      .filter(([name]) => name.startsWith("--qk-color-"))
  ));
}

let light: ReturnType<typeof colors> | undefined;
let dark: ReturnType<typeof colors> | undefined;

/** The shared entry is also used by controls that never request a code palette. */
export const codeBlockColors = {
  /** @returns Stable source colors for an explicit light scheme. */
  get light() { return light ??= colors("light"); },
  /** @returns Stable source colors for an explicit dark scheme. */
  get dark() { return dark ??= colors("dark"); }
};

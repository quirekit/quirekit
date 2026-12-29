import { createTheme, createUiThemeCssVariables, type QuireKitTheme } from "@quirekit/ui";
import type { BlockCodeDisplay, BlockCodeSurface } from "./types";

const themes = new WeakMap<QuireKitTheme, Partial<Record<"light" | "dark", QuireKitTheme>>>();

/**
 * Changes the color scheme through the public theme compiler, retaining host density and typography.
 * @param host - Immutable theme of the owning editor.
 * @param scheme - Persistent code preference or inherited document scheme.
 * @returns Shared complete theme, including the component token authority.
 */
export function blockCodeTheme(host: QuireKitTheme, scheme: BlockCodeDisplay["theme"]): QuireKitTheme {
  if (scheme === "auto" || scheme === host.scheme) return host;
  let variants = themes.get(host);
  if (!variants) { variants = {}; themes.set(host, variants); }
  if (!variants[scheme]) {
    const compiled = createTheme({ scheme, profile: host.profile, sources: host.sources });
    variants[scheme] = { ...host, scheme, color: compiled.color, scales: compiled.scales,
      alphaScales: compiled.alphaScales, elevation: compiled.elevation };
  }
  return variants[scheme];
}

/**
 * @param surface - Persistent code node. The portalled controls use the same theme as the node.
 * @param theme - An explicit override, or undefined to inherit the document.
 * @returns Remove only variables written by this projection.
 */
export function projectBlockCodeTheme(surface: BlockCodeSurface, theme?: QuireKitTheme): (() => void) | undefined {
  if (!theme) return;
  const variables = createUiThemeCssVariables(theme);
  for (const [name, color] of Object.entries(variables)) surface.dom.style.setProperty(name, color);
  surface.dom.dataset.qkScheme = theme.scheme;
  return () => {
    for (const name of Object.keys(variables)) surface.dom.style.removeProperty(name);
    delete surface.dom.dataset.qkScheme;
  };
}

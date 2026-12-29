import { editorFontHubText } from "./labels";

/** @param zh Use Chinese for an unconfigured standalone library.
 * @param imported Installed document resources. @param sources Registered catalog providers.
 * @param message Optional host messages, including per-editor overrides.
 * @returns Hub title, ordered tabs and live management counts. */
export function editorFontHubNavigation(zh: boolean, imported: number, sources: number,
  message?: (key: "fontHub" | "fontCatalog" | "importedFonts" | "fontSources") => string
) {
  const title = message?.("fontHub") ?? editorFontHubText(zh, "fontHub");
  const tabs = [
    { value: "catalog", label: message?.("fontCatalog") ?? editorFontHubText(zh, "fontCatalog") },
    { value: "imported", label: message?.("importedFonts") ?? editorFontHubText(zh, "importedFonts") },
    { value: "sources", label: message?.("fontSources") ?? editorFontHubText(zh, "fontSources") }
  ];
  /** @param value Active tab. @returns Count even when empty, or undefined for the full catalog. */
  function count(value: string): number | undefined {
    if (value === "imported") return imported;
    if (value === "sources") return sources;
    return undefined;
  }
  return { title, tabs, count };
}

/** The font workspace keeps its catalog and source forms in the same dialog on small and large screens. */
export const editorFontHubSurface = {
  className: "qk-classic-font-hub",
  size: "large",
  height: 600,
  maskClosable: true
} as const;

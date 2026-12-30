import type { BuiltinClassicEditorMessageKey, BuiltinClassicEditorMessageParameters } from "../localization";

/** @param item - One conversion detail from the file service. @returns Whether its control needs manual linking. */
export function isUnlinkedControl(item: unknown): boolean {
  return typeof item === "object" && item !== null && "code" in item && item.code === "word-parameter-unlinked";
}

/**
 * Explain only the confirmed loss of a link. The file's field names and values stay out of the notice.
 * @param diagnostics - Structural records of an accepted import.
 * @param message - The host's localization resolver.
 * @returns One actionable notice for all affected controls, if any.
 */
export function classicParameterLinkNotice(diagnostics: readonly unknown[],
  message: (key: BuiltinClassicEditorMessageKey, parameters?: BuiltinClassicEditorMessageParameters) => string) {
  const count = diagnostics.filter(isUnlinkedControl).length;
  if (!count) return;
  return {
    title: message("documentUnlinkedControls", { count }),
    description: message("documentUnlinkedControlsDetail")
  };
}

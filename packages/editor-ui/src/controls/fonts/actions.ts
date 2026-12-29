/**
 * @param fields - Only settings declared by the provider may block a search.
 * @param settings - Draft or persisted values belonging to this provider.
 * @returns Keys requiring correction in display order.
 */
export function missingFontSettings(fields: readonly { key:string; required?:boolean | undefined }[] = [],
  settings: Readonly<Record<string, string>> = {}) {
  return fields.filter(field => field.required && !settings[field.key]?.trim()).map(field => field.key);
}

/**
 * @param id - Provider key.
 * @param field - Current provider's field.
 * @returns Native attributes shared by both inputs. Use a password fallback on browsers without text masking.
 */
export function fontSettingInput(id:string, field:{key:string; secret?:boolean | undefined}) {
  const mask = typeof CSS !== "undefined" && CSS.supports?.("-webkit-text-security","disc");
  return {
    type: field.secret && !mask ? "password" as const : "text" as const,
    name: `quirekit-font-source-${id}-${field.key}`,
    ...(field.secret ? {
      "data-1p-ignore":"true", "data-bwignore":"true", "data-form-type":"other", "data-lpignore":"true"
    } : {})
  };
}

/**
 * @param pending - A family operation is in progress.
 * @param mounted - Available through an existing stylesheet.
 * @param imported - This exact catalog entry has been added.
 * @returns Shared card state and action label, including another source supplying the same name.
 */
export function fontFamilyState(pending:boolean, mounted:boolean, imported:boolean) {
  return pending ? "pending" : mounted ? "mounted" : imported ? "imported" : "available";
}

/**
 * @param library - Host capabilities. A format requires both inspection and explicit approval.
 * @param text - Active product translations, including host overrides.
 * @returns Formats in initial selection order.
 */
export function fontSourceFormats(library: {
  inspectStylesheetSource?: unknown; enableStylesheetSource?: unknown;
  inspectCustomSource?: unknown; enableCustomSource?: unknown;
} | undefined, text: (key: "stylesheet" | "catalogJson") => string) {
  return [
    ...(library?.inspectStylesheetSource && library.enableStylesheetSource ? [{ value:"css", label:text("stylesheet") }] : []),
    ...(library?.inspectCustomSource && library.enableCustomSource ? [{ value:"json", label:text("catalogJson") }] : [])
  ];
}

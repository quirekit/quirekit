import { projectTextPosition, projectTextScale } from "./scale/projection";
import { readEffectiveDirectEmphasisState } from "@quirekit/extension-text-style";
import { collectClassicSelectedTextSegments } from "@classic/extensions/typography/effective-format/selection";
import { resolveClassicEffectiveFontSize } from "@classic/extensions/typography/effective-format";
import { classicMarkValue } from "./value";
import { projectTextEffects } from "./effects/projection";
import { collectClassicSelectedCanvasStyles } from "@classic/extensions/typography/effective-format/canvas-style";
import { projectWordArt } from "./effects/word-art";
import { readDocumentThemeAccents } from "./effects/theme";
import { projectHiddenText } from "./hidden/projection";
import { projectCharacterGrid } from "./grid/projection";
import type { QuireEditor } from "@quirekit/core";
import { normalizeLetterSpacing } from "@quirekit/extension-text-style";

/** @param create - Resolve one derived value on demand. @returns One lazy value within this selection only. */
function memo<T>(create: () => T) {
  let result: {value:T} | undefined;
  return () => (result ??= {value:create()}).value;
}

/**
 * @param editor - Editor with one accepted selection.
 * @returns Lazily resolved fields sharing one text segment list and one style projection.
 */
export function projectClassicTextPanel(editor: QuireEditor) {
  const segments = memo(() => collectClassicSelectedTextSegments(editor));
  const valueCache = new Map<string,unknown>();
  const styles = memo(() => collectClassicSelectedCanvasStyles(editor,segments()));
  const effects = memo(() => projectTextEffects(styles()));
  const scale = memo(() => projectTextScale(styles()));
  const position = memo(() => projectTextPosition(styles()));
  const grid = memo(() => projectCharacterGrid(styles()));
  const hidden = memo(() => projectHiddenText(styles()));
  const wordArt = memo(() => projectWordArt(segments(),styles()));
  const themeAccents = memo(() => readDocumentThemeAccents(editor.state.doc.attrs));
  const size = memo(() => {
    const font = resolveClassicEffectiveFontSize(editor);
    return font.kind === "single" ? font.value : null;
  });
  /** @param name - Mark owner. @param field - Optional scalar attribute. @param fallback - Value for absent attributes. @returns Uniform selection value, or undefined for mixed. */
  function value(name: string, field?: string, fallback: unknown = null): unknown {
    const key = `${name}:${field ?? ""}:${String(fallback)}`;
    if (valueCache.has(key)) return valueCache.get(key);
    if (!field && (name === "bold" || name === "italic")) {
      const result = readEffectiveDirectEmphasisState(editor.state, name);
      valueCache.set(key, result); return result;
    }
    const result = classicMarkValue(segments(), name, field, fallback);
    valueCache.set(key, result); return result;
  }
  const spacing = memo(() => {
    const normalized = normalizeLetterSpacing(value("textStyle","letterSpacing","0pt"));
    return normalized === null ? null : Number.parseFloat(normalized);
  });
  return {
    value, disabled:!editor.isEditable,
    get size() { return size(); },
    get scale() { return scale(); },
    get position() { return position(); },
    get spacing() { return spacing(); },
    get effects() { return effects(); },
    get wordArt() { return wordArt(); },
    get themeAccents() { return themeAccents(); },
    get hidden() { return hidden(); },
    get characterGrid() { return grid(); }
  };
}

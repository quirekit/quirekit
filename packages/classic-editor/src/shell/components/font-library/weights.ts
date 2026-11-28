import { formatQuireFontFaceName } from "@quirekit/core";
import type { ClassicEditorLocale, ClassicEditorMountedFontFamily } from "@classic/types";
import { resolveBuiltinClassicEditorMessage } from "@classic/localization";

/** Weights listed as separate face names; 400 and 700 stay on the family and the bold toggle. */
const faceWeights = [100, 200, 300, 500, 600, 800, 900] as const;

/**
 * Adds weight face names (`Noto Sans SC Light`) after each mounted family.
 *
 * The document stores the face name, which layout renders through the mounted
 * family at the named weight, so a picker row needs no extra font assets.
 *
 * @param families - Application-mounted families in picker order.
 * @param locale - Current product language for the weight labels.
 * @returns Families with their weight faces inserted directly after them.
 */
export function expandClassicMountedFontWeights(
  families: readonly ClassicEditorMountedFontFamily[],
  locale: ClassicEditorLocale
): readonly ClassicEditorMountedFontFamily[] {
  return families.flatMap((entry) => {
    const weights = entry.weights;
    if (weights === undefined) return [entry];
    const label = entry.displayName ?? entry.family;
    const faces = faceWeights
      .filter((weight) => weights.kind === "discrete"
        ? weights.values.includes(weight)
        : weight >= weights.min && weight <= weights.max)
      .flatMap((weight) => {
        const family = formatQuireFontFaceName(entry.family, weight);
        return family === null ? [] : [{
          family,
          displayName: `${label} ${resolveBuiltinClassicEditorMessage(locale, `fontWeight${weight}`)}`
        }];
      });
    return [entry, ...faces];
  });
}

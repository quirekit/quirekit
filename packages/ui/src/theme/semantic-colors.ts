import { createTextTokens } from "./text";
import { chooseReadableForeground, createFeedback } from "./feedback";
import { formatQuireRgbAlpha, parseQuireHexColor } from "../tokens";
import type { QuireKitSemanticColorTokens, QuireKitTheme, QuireKitThemeColorScales } from "./types";
import type { QuireKitBaseOpacityTokens } from "../tokens";

/**
 * Maps atomic palettes into stable editor-facing color roles.
 *
 * @param scales - Generated neutral and chromatic palettes.
 * @param scheme - Owning color scheme.
 * @param opacity - Approved base opacity scale used by semantic color roles.
 * @param useNeutralAction - Whether the primary action follows the neutral palette.
 * @param white - Base white for light page, raised and overlay surfaces.
 * @returns Immutable semantic color tokens.
 */
export function createSemanticColors(
  scales: QuireKitThemeColorScales,
  scheme: QuireKitTheme["scheme"],
  opacity: QuireKitBaseOpacityTokens,
  useNeutralAction: boolean,
  white: string | undefined
): QuireKitSemanticColorTokens {
  const neutral = scales.neutral;
  const primary = scales.primary;
  // Light surfaces match the white document paper; a tinted step-one surface reads as muddy beside it.
  const lightSurface = white ?? neutral[1];
  const surfacePage = scheme === "light" ? lightSurface : neutral[2];
  const surfaceOverlay = scheme === "light" ? lightSurface : neutral[3];
  const actionPrimary = useNeutralAction ? neutral[11] : primary[6];
  const actionText = useNeutralAction ? actionPrimary : createFeedback(primary, scheme).text;
  const actionHover = useNeutralAction ? neutral[10] : (scheme === "light" ? primary[7] : primary[5]);
  const actionPressed = useNeutralAction
    ? (scheme === "light" ? neutral[11] : neutral[9])
    : (scheme === "light" ? primary[8] : primary[4]);
  const onAccent = chooseReadableForeground(actionPrimary);
  const surface = Object.freeze({
    transparent: formatQuireRgbAlpha(
      parseQuireHexColor(neutral[1]),
      opacity[0]
    ),
    workspace: scheme === "light" ? neutral[3] : neutral[1],
    page: surfacePage,
    chrome: scheme === "light" ? neutral[2] : neutral[3],
    subtle: scheme === "light" ? neutral[2] : neutral[3],
    raised: scheme === "light" ? lightSurface : neutral[3],
    overlay: surfaceOverlay,
    inverse: neutral[11],
    hover: scheme === "light" ? neutral[3] : neutral[4],
    pressed: neutral[5],
    selected: neutral[4],
    disabled: neutral[2],
    scrim: formatQuireRgbAlpha(
      parseQuireHexColor(scheme === "light" ? neutral[11] : neutral[1]),
      scheme === "light" ? opacity[42] : opacity[68]
    )
  });
  return Object.freeze({
    surface,
    text: createTextTokens(
      neutral,
      useNeutralAction ? actionPrimary : scheme === "light" ? primary[6] : primary[9],
      onAccent
    ),
    icon: Object.freeze({
      primary: neutral[11],
      secondary: neutral[9],
      disabled: neutral[7],
      onAccent
    }),
    border: Object.freeze({
      subtle: neutral[4],
      default: neutral[5],
      control: neutral[6],
      strong: neutral[7],
      focus: actionText,
      disabled: neutral[4]
    }),
    action: Object.freeze({
      primary: actionPrimary,
      text: actionText,
      hover: actionHover,
      pressed: actionPressed,
      soft: useNeutralAction ? neutral[3] : primary[1],
      softHover: useNeutralAction ? neutral[4] : primary[2],
      softPressed: useNeutralAction ? neutral[5] : primary[3],
      foreground: onAccent
    }),
    info: createFeedback(scales.info, scheme),
    success: createFeedback(scales.success, scheme),
    warning: createFeedback(scales.warning, scheme),
    danger: createFeedback(scales.danger, scheme),
    selection: Object.freeze({
      document: formatQuireRgbAlpha(parseQuireHexColor(primary[6]), opacity[30]),
      remote: formatQuireRgbAlpha(parseQuireHexColor(scales.info[6]), opacity[30]),
      dropTarget: formatQuireRgbAlpha(parseQuireHexColor(scales.success[6]), opacity[30])
    })
  });
}

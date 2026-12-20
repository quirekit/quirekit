import { createSpacing } from "./spacing";
import {
  generateQuireKitAlphaScale,
  generateQuireKitColorScale,
  defaultBaseTokens,
  resolveQuireKitNeutralScale
} from "../tokens";
import type {
  CreateThemeOptions,
  QuireKitSemanticTypographyRole,
  QuireKitTheme,
  QuireKitThemeColorScales,
  QuireKitThemeColorSources,
  QuireKitThemeProfile
} from "./types";
import type { QuireKitBaseColorSources } from "../tokens";
import { createSemanticColors } from "./semantic-colors";

/**
 * Compiles semantic color tokens from base tokens and a theme profile.
 *
 * @param options - Theme profile, scheme, base-token, and source-role overrides.
 * @returns Immutable semantic theme ready for CSS or component-token projection.
 */
export function createTheme(
  options: CreateThemeOptions = {}
): QuireKitTheme {
  const profile = options.profile ?? "precision";
  const scheme = options.scheme ?? "light";
  const tokens = options.tokens ?? defaultBaseTokens;
  const sources = Object.freeze({
    ...resolveThemeSources(profile, tokens.color.source),
    ...options.sources
  });
  const neutral = resolveQuireKitNeutralScale(scheme, tokens.color, profile);
  const generationOptions = Object.freeze({ background: neutral[1] });
  const scales: QuireKitThemeColorScales = Object.freeze({
    neutral,
    primary: generateQuireKitColorScale(sources.primary, scheme, tokens.color, generationOptions),
    info: generateQuireKitColorScale(sources.info, scheme, tokens.color, generationOptions),
    success: generateQuireKitColorScale(sources.success, scheme, tokens.color, generationOptions),
    warning: generateQuireKitColorScale(sources.warning, scheme, tokens.color, generationOptions),
    danger: generateQuireKitColorScale(sources.danger, scheme, tokens.color, generationOptions)
  });
  const alphaScales: QuireKitThemeColorScales = Object.freeze({
    neutral: generateQuireKitAlphaScale(scales.neutral, scales.neutral[1]),
    primary: generateQuireKitAlphaScale(scales.primary, scales.neutral[1]),
    info: generateQuireKitAlphaScale(scales.info, scales.neutral[1]),
    success: generateQuireKitAlphaScale(scales.success, scales.neutral[1]),
    warning: generateQuireKitAlphaScale(scales.warning, scales.neutral[1]),
    danger: generateQuireKitAlphaScale(scales.danger, scales.neutral[1])
  });
  const typography = tokens.typography;
  const elevation = scheme === "light" ? tokens.elevation.light : tokens.elevation.dark;
  return Object.freeze({
    profile,
    scheme,
    sources,
    scales,
    alphaScales,
    color: createSemanticColors(
      scales,
      scheme,
      tokens.opacity,
      sources.primary === tokens.color.source.ink,
      tokens.color.white
    ),
    typography: Object.freeze({
      display: typographyRole(typography.family.product, typography.size[40], typography.lineHeight[40], typography.weight.semibold, typography.letterSpacing.tight),
      pageTitle: typographyRole(typography.family.product, typography.size[28], typography.lineHeight[28], typography.weight.semibold, typography.letterSpacing.tight),
      sectionTitle: typographyRole(typography.family.product, typography.size[20], typography.lineHeight[20], typography.weight.semibold, typography.letterSpacing.tight),
      heading: typographyRole(typography.family.product, typography.size[16], typography.lineHeight[16], typography.weight.semibold, typography.letterSpacing.normal),
      body: typographyRole(typography.family.product, typography.size[14], typography.lineHeight[14], typography.weight.regular, typography.letterSpacing.normal),
      control: typographyRole(typography.family.product, typography.size[14], typography.lineHeight[14], typography.weight.medium, typography.letterSpacing.normal),
      compact: typographyRole(typography.family.product, typography.size[13], typography.lineHeight[13], typography.weight.regular, typography.letterSpacing.normal),
      helper: typographyRole(typography.family.product, typography.size[12], typography.lineHeight[12], typography.weight.regular, typography.letterSpacing.normal),
      code: typographyRole(typography.family.mono, typography.size[12], typography.lineHeight[12], typography.weight.regular, typography.letterSpacing.normal)
    }),
    spacing: createSpacing(tokens.spacing),
    radius: Object.freeze({ page: tokens.radius[2], control: tokens.radius[4], group: tokens.radius[6], overlay: tokens.radius[8], dialog: tokens.radius[12], pill: tokens.radius[999] }),
    borderWidth: Object.freeze({ none: tokens.borderWidth[0], default: tokens.borderWidth[1], focus: tokens.borderWidth[2] }),
    elevation: Object.freeze({ flat: elevation[0], raised: elevation[1], overlay: elevation[2], modal: elevation[3] }),
    motion: Object.freeze({ feedbackDuration: tokens.motion.duration[120], controlDuration: tokens.motion.duration[180], overlayDuration: tokens.motion.duration[240], standardEasing: tokens.motion.easing.standard, enterEasing: tokens.motion.easing.decelerate, exitEasing: tokens.motion.easing.accelerate }),
    opacity: Object.freeze({ transparent: tokens.opacity[0], disabled: tokens.opacity[42], muted: tokens.opacity[68], drag: tokens.opacity[78], pressed: tokens.opacity[88], hover: tokens.opacity[94], opaque: tokens.opacity[100] }),
    layer: Object.freeze({ base: tokens.layer[0], chrome: tokens.layer[100], overlay: tokens.layer[1000], modal: tokens.layer[1100], toast: tokens.layer[1200], tooltip: tokens.layer[1300] }),
    control: Object.freeze({ compact: tokens.size[24], dense: tokens.size[26] ?? "26px", default: tokens.size[28], regular: tokens.size[32], comfortable: tokens.size[36], large: tokens.size[40], icon: tokens.size[16], iconLarge: tokens.size[20], touchTarget: tokens.size[44] })
  });
}

/**
 * Creates one immutable semantic typography role.
 *
 * @param fontFamily - Approved font-family stack.
 * @param fontSize - Approved base font size.
 * @param lineHeight - Approved base line height.
 * @param fontWeight - Approved base font weight.
 * @param letterSpacing - Approved base letter spacing.
 * @returns Immutable semantic typography role.
 */
function typographyRole(fontFamily: string, fontSize: string, lineHeight: string, fontWeight: number, letterSpacing: string): QuireKitSemanticTypographyRole {
  return Object.freeze({ fontFamily, fontSize, lineHeight, fontWeight, letterSpacing });
}

/**
 * Resolves source roles selected by a theme profile from base colors.
 *
 * @param profile - Theme profile identity.
 * @param source - Base named chromatic sources.
 * @returns Immutable source-role mapping.
 */
function resolveThemeSources(
  profile: QuireKitThemeProfile,
  source: QuireKitBaseColorSources
): QuireKitThemeColorSources {
  return Object.freeze({
    primary: profile === "ink" ? source.ink : source.cobalt,
    info: source.blue,
    success: source.green,
    warning: source.amber,
    danger: source.red
  });
}

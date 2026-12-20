import type { QuireKitTheme } from "../../theme";
import type { QuireKitBadgeColorTokens, QuireKitBadgeTokens } from "./types";

/**
 * Maps notification markers to existing semantic colors, without a separate palette.
 * @param theme - Active semantic theme.
 * @returns Badge color and geometry configuration.
 */
export function createBadgeTokens(theme: QuireKitTheme): QuireKitBadgeTokens {
  const color = theme.color;
  const digit = theme.typography.helper.fontSize;
  return Object.freeze({
    paddingInline: `calc(${theme.spacing.inline} / 2)`, dotSize: theme.spacing.inline,
    size: {
      xs: { height: `calc(${digit} + ${theme.spacing.inlineTight})`, fontSize: digit },
      sm: { height: `calc(${digit} + ${theme.spacing.inline})`, fontSize: digit },
      md: { height: `calc(${digit} + 2 * ${theme.spacing.inlineTight})`, fontSize: theme.typography.compact.fontSize }
    },
    radius: theme.radius.pill, borderWidth: theme.borderWidth.default,
    color: {
      neutral: { text: color.text.secondary, surface: color.surface.subtle, border: color.border.default, solid: color.surface.inverse, onSolid: color.text.inverse },
      primary: { text: color.action.text, surface: color.action.soft, border: color.action.primary, solid: color.action.primary, onSolid: color.action.foreground },
      info: feedback(color.info), success: feedback(color.success), warning: feedback(color.warning), danger: feedback(color.danger)
    }
  });
}

/**
 * Selects only the five static badge roles from a feedback family.
 * @param color - Existing feedback semantics.
 * @returns The Badge color contract, without unrelated interaction states.
 */
function feedback(color: QuireKitTheme["color"]["info"]): QuireKitBadgeColorTokens {
  return { text: color.text, surface: color.surface, border: color.border, solid: color.solid, onSolid: color.onSolid };
}

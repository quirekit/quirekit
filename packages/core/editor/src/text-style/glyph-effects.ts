import type { QuireCanvasTextEffect, QuireMarkCanvasStyle, QuireResolvedTextEffect } from "../types";

const glyphEffects = ["outline", "shadow", "emboss", "imprint"] as const;

/**
 * Folds complete effect sets and independent overrides in inheritance order.
 * @param deltas - Canvas style deltas, from inherited to direct formatting.
 * @returns Effective effects, retaining undefined for an undeclared value.
 */
export function resolveQuireCanvasGlyphEffects(
  deltas: readonly (QuireMarkCanvasStyle | null | undefined)[]
): QuireMarkCanvasStyle["glyphEffects"] {
  let effects: QuireMarkCanvasStyle["glyphEffects"];
  for (const delta of deltas) {
    if (Array.isArray(delta?.glyphEffects)) {
      effects = delta.glyphEffects.filter(effect => glyphEffects.includes(effect));
    }
    if (delta?.glyphEffectOverrides) {
      // Independent overrides retain inherited peers in canonical paint order.
      effects = glyphEffects.filter(effect =>
        delta.glyphEffectOverrides?.[effect] ?? effects?.includes(effect) ?? false);
    }
  }
  return effects;
}

/**
 * Folds text effect parts in inheritance order; each present part replaces the inherited one.
 * @param deltas - Canvas style deltas, from inherited to direct formatting.
 * @returns Effective effect, or undefined when every part is plain.
 */
export function resolveQuireCanvasTextEffect(
  deltas: readonly (QuireMarkCanvasStyle | null | undefined)[]
): QuireResolvedTextEffect | undefined {
  let fill: QuireCanvasTextEffect["fill"], outline: QuireCanvasTextEffect["outline"], shadow: QuireCanvasTextEffect["shadow"];
  for (const delta of deltas) {
    const effect = delta?.textEffect;
    if (effect?.fill !== undefined) fill = effect.fill;
    if (effect?.outline !== undefined) outline = effect.outline;
    if (effect?.shadow !== undefined) shadow = effect.shadow;
  }
  const result = { ...(fill === undefined || fill.kind === "solid" ? {} : { fill }), ...(outline ? { outline } : {}), ...(shadow ? { shadow } : {}) };
  return Object.keys(result).length === 0 ? undefined : result;
}

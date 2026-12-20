import { getPresentationTheme, getShapeRunFormat, type PresentationData, type SlideShapeData } from "@quirekit/office-kit-pptx";

/**
 * @param shape - Text shape.
 * @param paragraph - Paragraph index.
 * @param run - Run index.
 * @returns The opacity the run's own colour states (its `alpha` transform), 1 without one.
 */
export function runOpacity(shape: SlideShapeData, paragraph: number, run: number): number {
  const alpha = getShapeRunFormat(shape, paragraph, run)?.colorTransforms?.find(transform => transform.kind === "alpha");
  return alpha && "value" in alpha && typeof alpha.value === "number" ? alpha.value : 1;
}

/** Colours of the default theme, for decks without one. */
const fallbackTheme: Readonly<Record<string, string>> = {
  tx1: "#000000", bg1: "#FFFFFF", accent1: "#4472C4", accent2: "#ED7D31", accent3: "#A5A5A5", accent4: "#FFC000", accent5: "#5B9BD5", accent6: "#70AD47"
};

/**
 * @param presentation - Deck.
 * @returns The theme colours style previews and tints are computed from, as `#RRGGBB`.
 */
export function themePalette(presentation: PresentationData): Readonly<Record<string, string>> {
  const theme = getPresentationTheme(presentation);
  if (!theme) return fallbackTheme;
  return {
    tx1: theme.dark1, bg1: theme.light1, tx2: theme.dark2, bg2: theme.light2, dk1: theme.dark1, lt1: theme.light1, dk2: theme.dark2, lt2: theme.light2,
    accent1: theme.accent1, accent2: theme.accent2, accent3: theme.accent3, accent4: theme.accent4, accent5: theme.accent5, accent6: theme.accent6
  };
}

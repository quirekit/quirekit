import type { QuireParagraphDecorationBorder } from "../../../layout/engine/block-types";

/** Physical side after paragraph direction has been resolved. */
export type ParagraphDecorationSide = "top" | "right" | "bottom" | "left";
/** Only the sides actually painted by the current pagination fragment. */
export type ParagraphFragmentBorders = Readonly<Partial<Record<ParagraphDecorationSide, QuireParagraphDecorationBorder>>>;


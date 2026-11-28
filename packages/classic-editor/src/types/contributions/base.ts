import type { ClassicEditorRenderContext } from "../context";
import type { ClassicEditorAudience } from "../ui";

/** Shared fields carried by every product contribution. */
/**
 * Narrow-screen placement: the Text or Paragraph edit-bar panel, or the top bar's history
 * controls; false leaves a desktop-only group or control out of the compact layout.
 */
export type ClassicEditorMobileGroupPlacement = "text" | "paragraph" | "history" | false;

export interface ClassicEditorContributionBase {
  /** Stable contribution id, unique across the product registry. */
  readonly id: string;
  /** Surface audience, further restricted by the owning plugin audience. */
  readonly audience?: ClassicEditorAudience | undefined;
  /** Optional feature that must be enabled before this contribution is visible. */
  readonly feature?: string | undefined;
  /** Stable ascending display order. */
  readonly order?: number | undefined;
  /** Display order on the narrow-screen edit bar; defaults to `order`. */
  readonly mobileOrder?: number | undefined;
  /** Narrow-screen placement of a ribbon group, or of one ribbon item overriding its group; omitted ones stay with their tab. */
  readonly mobile?: ClassicEditorMobileGroupPlacement | undefined;
  /**
   * Reports whether the contribution applies to the current mounted product.
   *
   * @param context - Latest mounted product context.
   * @returns Whether the contribution may be considered for presentation.
   */
  readonly when?: ((context: ClassicEditorRenderContext) => boolean) | undefined;
}

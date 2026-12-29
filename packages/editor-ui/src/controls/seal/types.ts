import type { SealDesign, SealLibraryItem } from "@quirekit/seal";

/** Certificate state of one library item, as its host knows it. */
export interface EditorSealBindingState {
  /** Whether a usable certificate is bound to the appearance. */ readonly bound: boolean;
  /** Whether that certificate belongs to a test provider. */ readonly test?: boolean | undefined;
  /** Certificate holder as reported by its provider. */ readonly holder?: string | undefined;
  /** Display value for the validity end. */ readonly validTo?: string | undefined;
  /** Whether a binding request for the item is pending. */ readonly busy?: boolean | undefined;
}

/** A host action offered in the menu of one library item, such as binding a certificate. */
export interface EditorSealLibraryAction {
  /** Value emitted with the `action` event. */ readonly value: string;
  /** Localized menu label. */ readonly label: string;
  /** Whether the action is unavailable now. */ readonly disabled?: boolean | undefined;
}

/** One placement awaiting a signature in a fixed-layout document. */
export interface EditorSealPlacementListItem {
  /** Native identity used for selection and removal. */ readonly id: string;
  /** Name of the assigned signature or seal. */ readonly name: string;
  /** Current location or placement scope. */ readonly detail?: string | undefined;
}
import type { QuireKitDescriptionItem } from "@quirekit/ui/shared";

/** Result label supplied by the document's verifier. */
export interface EditorSignatureReviewStatus {
  /** Localized result. */
  readonly label: string;
  /** Visual severity. */
  readonly color: "neutral" | "success" | "warning" | "danger";
}

/** Summary of verification for the visible document revision. */
export interface EditorSignatureReviewOverview extends EditorSignatureReviewStatus {
  /** Counts and any consequences for the document. */
  readonly summary: string;
}

/** Related findings presented under a signature's section heading. */
export interface EditorSignatureReviewGroup {
  /** Unique heading within this signature. */
  readonly title: string;
  /** Labelled facts made available by the verifier. */
  readonly items: readonly QuireKitDescriptionItem[];
  /** Context about the evidence in this section. */
  readonly note?: string;
}

/** One selectable result in signed document order. */
export interface EditorSignatureReviewEntry {
  /** Stable key within the report. */
  readonly key: string;
  /** Identity shown on the card. */
  readonly title: string;
  /** Short secondary identity or physical page. */
  readonly subtitle: string;
  /** Verification outcome for this entry. */
  readonly status: EditorSignatureReviewStatus;
  /** Plain-language consequence of the result. */
  readonly conclusion: string;
  /** Verification details in display order. */
  readonly groups: readonly EditorSignatureReviewGroup[];
}

/** A seal being designed: the preset it started from and the current design. */
export interface EditorSealDraft {
  /** Identity of the preset, from `sealPresets`. */
  readonly preset: string;
  /** Current design. */
  readonly design: SealDesign;
}

/** A signature or seal just created, before the host stores it with an identity. */
export type EditorSealLibraryDraft = Pick<SealLibraryItem, "kind" | "name" | "png" | "size" | "source">;

/** A host-provided font choice for typed signatures. */
export interface EditorSignatureFont {
  /** User-visible font name. */ readonly label: string;
  /** CSS font-family list loaded by the host. */ readonly family: string;
}

/** Signature form consumed by its parent creation dialog. */
export interface EditorSignatureFormHandle {
  /** @returns Rasterized signature draft from the current form. */
  create(): Promise<EditorSealLibraryDraft>;
}

/** Design fields with identical editing behavior in each host framework. */
export type EditorSealField = "name" | "line" | "centre" | "code" | "width" | "height" | "border";

import type { SealDesign, SealLibraryItem } from "@quirekit/seal";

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

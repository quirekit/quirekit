import type { DocumentPropertiesProps, DocumentProperty } from "@quirekit/msfe-markdown-extras";

/** Retains the original transaction target while a field is being edited. */
export interface MdPropertyDraft {
  /** Captured source snapshot. */ view: DocumentPropertiesProps;
  /** Existing typed entry or a new field. */ entry: DocumentProperty | undefined;
  /** Stable key for existing entries. */ key: string;
  /** Local input before coercion to the original type. */ text: string;
}

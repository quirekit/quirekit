import type { Element } from "@xmldom/xmldom";

/** Native presentation associated with a progress validation. */
export interface XlsxProgressPresentation {
  /** Data bar fill stored by the spreadsheet producer. */
  readonly color: string;
  /** Conditional rules owned by this single progress range. */
  readonly conditions: readonly Element[];
  /** Whether the producer used a WPS custom validation and solid-bar extension. */
  readonly wps: boolean;
}

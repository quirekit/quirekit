/** One choice of usable context. */
export interface ContextLimitChoice {
  /** Value for the select control: tokens, or "model". */
  readonly value: string;
  /** Size, and why it is preselected. */
  readonly label: string;
}

/** Model notifications shared by both public fields. */
export interface HierarchyPickerEmits {
  /** Requests a new selection. */
  'update:modelValue': [value: string[]];
  /** Reports a committed selection or clear/reset. */
  valueChange: [value: string[]];
  /** Requests popup state. */
  'update:open': [open: boolean];
  /** Reports a popup transition. */
  openChange: [open: boolean];
}

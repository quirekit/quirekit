import type { QuireKitHierarchyPickerProps, QuireKitTreeSelectProps, QuireKitCascaderProps } from "@quirekit/ui/shared";

/** Selection array shared by path and tree selectors. */
export interface HierarchyProps extends Omit<QuireKitHierarchyPickerProps, "modelValue" | "defaultValue"> {
  /** Controlled identifiers, empty to clear. */
  value?: readonly string[];
  /** Initial identifiers. */
  defaultValue?: readonly string[];
  /** Requested complete selection after edits or native reset. */
  onValueChange?: (value: string[]) => void;
  /** Requested visibility of the selector. */
  onOpenChange?: (open: boolean) => void;
  /** Additional control class. */
  className?: string;
}

/** Tree selector with independent expansion and selection. */
export interface QuireTreeSelectProps extends HierarchyProps, Pick<QuireKitTreeSelectProps, "selectionMode" | "leafOnly"> {
  /** Controlled branch expansion. */
  expandedValue?: readonly string[];
  /** Initial branch expansion. */
  defaultExpandedValue?: readonly string[];
  /** Requested branch expansion. */
  onExpandedValueChange?: (value: string[]) => void;
}

/** Path selector that commits the full ancestry of one enabled leaf. */
export interface QuireCascaderProps extends HierarchyProps, Pick<QuireKitCascaderProps, "expandTrigger"> {}

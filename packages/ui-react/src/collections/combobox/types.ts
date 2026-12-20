import type { QuireKitComboboxGroup, QuireKitComboboxItem, QuireKitComboboxProps } from "@quirekit/ui/shared";
import type { AriaAttributes, HTMLAttributes, ReactNode, Ref } from "react";
import type { PortalOptions } from "../../providers/types";

/** Searchable single selection. The draft text and submitted value have independent owners. */
export interface QuireComboboxProps extends Omit<QuireKitComboboxProps<HTMLAttributes<HTMLDivElement>>, "modelValue">,
  AriaAttributes, Pick<PortalOptions, "portalTarget"> {
  /** Controlled identifier, null for no selection. */
  value?: string | null;
  /** Semantic selection, undefined after clearing. */
  onValueChange?: (value: string | undefined) => void;
  /** Text typed or projected into the input. */
  onInputValueChange?: (value: string) => void;
  /** Initially open the result list. */
  defaultOpen?: boolean;
  /** Requested popup visibility. */
  onOpenChange?: (open: boolean) => void;
  /** Override one option's visible contents. */
  renderItem?: (item: QuireKitComboboxItem) => ReactNode;
  /** Override the visible group name. */
  renderGroupLabel?: (group: QuireKitComboboxGroup) => ReactNode;
  /** No matches message. */
  empty?: ReactNode;
  /** Loading status contents. */
  loadingContent?: ReactNode;
  /** Additional root classes. */
  className?: string;
  /** Explicit input id for external labels. */
  id?: string;
  /** Native input ref. */
  ref?: Ref<HTMLInputElement>;
}

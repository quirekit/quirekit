import type { ReactNode, Ref } from "react";
import type {
  QuireKitCommandListHandle, QuireKitCommandListItemSlotProps, QuireKitCommandListProps,
  QuireKitCommandPaletteItem, QuireKitCommandPaletteProps, QuireKitCommandPaletteDialogProps
} from "@quirekit/ui/shared";

/** Linear commands using native buttons or an external input. */
export interface QuireCommandListProps extends QuireKitCommandListProps {
  /** Bridge for host key events. */
  ref?: Ref<QuireKitCommandListHandle>;
  /** Accepted command. */
  onSelect?: (key: string) => void;
  /** Override selection check. */
  renderLeading?: (scope: QuireKitCommandListItemSlotProps) => ReactNode;
  /** End adornment. */
  renderTrailing?: (scope: QuireKitCommandListItemSlotProps) => ReactNode;
}

/** Focus bridge for keyboard shortcuts in command hosts. */
export interface QuireCommandPaletteHandle {
  /** Focus the search box. */
  focus: () => void;
  /** Read the native search input. */
  getInputElement: () => HTMLInputElement | null;
}

/** Command execution and result presentation. */
export interface QuireCommandPaletteProps extends QuireKitCommandPaletteProps {
  /** Imperative focus access. */
  ref?: Ref<QuireCommandPaletteHandle>;
  /** Current query request. */
  onSearchChange?: ((search: string) => void) | undefined;
  /** Enabled command invocation. */
  onSelect?: (item: QuireKitCommandPaletteItem) => void;
  /** Retry a failed query. */
  onRetry?: () => void;
  /** Unmodified dismissal intent. */
  onEscape?: (event: KeyboardEvent) => void;
  /** Artwork before the label. */
  renderLeading?: (item: QuireKitCommandPaletteItem) => ReactNode;
  /** Alternative to shortcut keys. */
  renderTrailing?: (item: QuireKitCommandPaletteItem) => ReactNode;
  /** Supplementary guidance. */
  footer?: ReactNode;
}

/** Modal command host. */
export interface QuireCommandPaletteDialogProps extends QuireKitCommandPaletteDialogProps, Omit<QuireCommandPaletteProps, "ref"> {
  /** Optional opening control. */
  trigger?: ReactNode;
  /** Visibility request. */
  onOpenChange?: (open: boolean) => void;
}

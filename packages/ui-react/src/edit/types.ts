import type { QuireKitEditBarEntry, QuireKitEditBarKeyboardRequest, QuireKitMenuEntry,
  QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent } from "@quirekit/ui/shared";
import type { QuireKitToolbarRenderers, QuireToolbarProps } from "../toolbar/types";

/** Compact keyboard and category switcher. */
export interface QuireEditBarProps extends Pick<QuireToolbarProps, "renderItem" | "renderContent"> {
  /** Accessible bar name. */
  label: string;
  /** Entries in fixed order. */
  entries: readonly QuireKitEditBarEntry[];
  /** Additional commands. */
  more?: readonly QuireKitMenuEntry[];
  /** Keyboard visibility observed by the host. */
  keyboard?: boolean;
  /** Registered controls. */
  renderers?: QuireKitToolbarRenderers;
  /** Context passed to panel renderers. */
  context?: unknown;
  /** Destination for nested popups. */
  portalTarget?: string | HTMLElement;
  /** Controlled panel key. */
  panel?: string | null;
  /** Initial panel. */
  defaultPanel?: string | null;
  /** Request a different category. */
  onPanelChange?: (panel: string | null) => void;
  /** Command including its category path. */
  onExecute?: (event: QuireKitToolbarExecuteEvent) => void;
  /** Panel popup request. */
  onOpenChange?: (event: QuireKitToolbarOpenChangeEvent) => void;
  /** Return to or leave the host keyboard. */
  onKeyboardRequest?: (request: QuireKitEditBarKeyboardRequest) => void;
}
export type QuireKitEditBarProps = QuireEditBarProps;

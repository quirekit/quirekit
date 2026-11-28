import type { QuireKitEditBarEntry } from "../../components/edit-bar/types";
import type { QuireKitMenuEntry } from "../../components/menu/types";
import type { QuireKitToolbarRenderers } from "../toolbar/items/types";

/** Public properties for the mobile edit bar. */
export interface QuireKitEditBarProps {
  /** Accessible name of the bar. */
  readonly label: string;
  /** Category and object entries between the keyboard toggle and More, in their fixed order. */
  readonly entries: readonly QuireKitEditBarEntry[];
  /** Low-frequency tasks behind the trailing More menu; omitted or empty hides it. */
  readonly more?: readonly QuireKitMenuEntry[];
  /** Whether the soft keyboard is showing, as observed by the host. */
  readonly keyboard?: boolean;
  /** Registered custom controls and popup bodies used by panel rows. */
  readonly renderers?: QuireKitToolbarRenderers;
  /** Host state forwarded unchanged to custom renderers. */
  readonly context?: unknown;
  /** Owning portal target for menus and popups opened from the bar or a panel. */
  readonly portalTarget?: string | HTMLElement;
}

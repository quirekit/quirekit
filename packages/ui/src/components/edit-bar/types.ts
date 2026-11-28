import type { QuireKitToolbarRow } from "../toolbar/types";

/** One entry on the mobile edit bar. */
export interface QuireKitEditBarEntry {
  /** Stable identity, first in every execute path that starts at this entry. */
  readonly value: string;
  /** Accessible name and tooltip. */
  readonly label: string;
  /** Provider icon name. */
  readonly icon?: string;
  /** Visible text beside the icon, or in place of a missing icon. */
  readonly text?: string;
  /** Toolbar rows of the panel this entry opens in place of the keyboard; omitted for an immediate action. */
  readonly panel?: readonly QuireKitToolbarRow[];
  /** Shown on the bar (default), or listed in the trailing More menu and opened from there. */
  readonly placement?: "bar" | "more";
  /** Hidden entries take no place, as an object entry while no object is current. */
  readonly hidden?: boolean;
  /** Unavailable entries keep their place. */
  readonly disabled?: boolean;
}

/** Soft-keyboard transition the edit bar asks of its host, which owns the text input. */
export type QuireKitEditBarKeyboardRequest = "show" | "hide";

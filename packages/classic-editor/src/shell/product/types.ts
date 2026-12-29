import type { QuireKitMenuEntry } from "@quirekit/ui/shared";

/** An executable action projected by its owner, alongside file format services. */
export interface ClassicFileAction {
  /** Position in the product menu. */
  order?: number | undefined;
  /** Optional parent menu for extension commands. */
  menuId?: string | undefined;
  /** Localized group title. */
  menuLabel?: string | undefined;
  /** Visible action including availability, shortcut and command identity. */
  entry: QuireKitMenuEntry;
}

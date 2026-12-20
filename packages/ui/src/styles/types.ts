import type { QuireKitTheme } from "../theme/types";

/** Logical theme and the two places where physical CSS inheritance can start. */
export interface QuireKitThemeScope {
  /** Complete authority for JS consumers and detached portals. */
  readonly theme: QuireKitTheme;
  /** Theme of the immediately enclosing ordinary surface. */
  readonly parent: QuireKitTheme | undefined;
  /** Theme at a shared overlay host, before local scopes were applied. */
  readonly host: QuireKitTheme | undefined;
}

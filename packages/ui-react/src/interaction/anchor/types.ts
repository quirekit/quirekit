import type { QuireKitAnchorItem, QuireKitAnchorProps } from "@quirekit/ui/shared";
import type { ComponentPropsWithRef } from "react";

/** Native section links with reading-position tracking. */
export interface QuireAnchorProps extends QuireKitAnchorProps,
  Omit<ComponentPropsWithRef<"nav">, "title" | "children" | "onChange"> {
  /** The geometry-derived current heading, or an empty string when none is visible. */
  onChange?: (id: string) => void;
  /** Original native click, offered before scrolling. Calling preventDefault cancels navigation. */
  onNavigate?: (item: QuireKitAnchorItem, event: MouseEvent) => void;
}

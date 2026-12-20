import { Popover } from "@ark-ui/react/popover";
import type { TimeRangeEndpoint } from "@quirekit/ui/shared";
import { createContext, useContext, type ReactNode } from "react";

/** Only a desktop popup positions itself against the resident control. */
export const DesktopAnchor = createContext(false);

/** Field state for segments shown as one opening target. Null outside such a field, where segments accept typing. */
export const PressField = createContext<{
  /** Panel visibility. */
  open: boolean;
  /** Side edited by a range panel. */
  endpoint: TimeRangeEndpoint | undefined;
  /** Panel body announced by the opening target. */
  panelId: string;
} | null>(null);

/** @param props - The real input surface. @returns A desktop positioning target, excluding label and validation text. */
export function ControlAnchor({ children }: { children: ReactNode }) {
  return useContext(DesktopAnchor) ? <Popover.Anchor className="qk-picker__control-anchor">{children}</Popover.Anchor> : children;
}

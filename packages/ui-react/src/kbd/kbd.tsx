import { chordText, keyLabel } from "@quirekit/ui/shared";
import type { QuireKbdProps } from "./types";

/** @param props - Shortcut to display. @returns A visible key chord with a screen reader label. */
export function QuireKbd({ keys, label, size = "sm" }: QuireKbdProps) {
  return <kbd className={"qk-kbd qk-kbd--" + size}>
    <span aria-hidden="true">{chordText(keys)}</span><span className="sr-only">{label ?? keyLabel(keys)}</span>
  </kbd>;
}

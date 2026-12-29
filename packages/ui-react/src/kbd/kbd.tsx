import { useSyncExternalStore } from "react";
import { chordText, isApple, keyLabel } from "@quirekit/ui/shared";
import type { QuireKbdProps } from "./types";

/** @returns Cleanup; hardware does not change while a page is open. */
const subscribe = () => () => undefined;

/** @param props - Shortcut to display. @returns A visible key chord with a screen reader label. */
export function QuireKbd({ keys, label, size = "sm" }: QuireKbdProps) {
  // A server cannot know the reader's hardware, so the first client pass repeats its answer.
  const apple = useSyncExternalStore(subscribe, isApple, () => false);
  return <kbd className={"qk-kbd qk-kbd--" + size}>
    <span aria-hidden="true">{chordText(keys, apple)}</span><span className="sr-only">{label ?? keyLabel(keys, apple)}</span>
  </kbd>;
}

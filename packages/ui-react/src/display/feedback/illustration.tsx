import { displayIllustrations } from "@quirekit/ui/shared";
import { createElement } from "react";
import type { FeedbackSlot, IllustrationProps } from "./types";

/** @param slot - Custom content. @param context - Effective visual state. @returns Rendered host content. */
export function renderFeedback<T>(slot: FeedbackSlot<T>, context: T) {
  return typeof slot === "function" ? slot(context) : slot;
}

/** @param props - Host recipe and illustration. @returns Theme-aware SVG with the shared paint order. */
export function Illustration({ className, scene }: IllustrationProps) {
  return <svg className={className} data-illustration={scene} viewBox="0 0 160 104" fill="none"
    xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <ellipse cx="80" cy="93" rx="55" ry="5" fill="var(--qk-color-surface-subtle)" />
    <g stroke="var(--qk-color-border-default)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <g>{displayIllustrations[scene].map(([tag, attributes], key) => {
        const { "stroke-width": strokeWidth, "stroke-dasharray": strokeDasharray, ...rest } = attributes;
        return createElement(tag, { key, ...rest, strokeWidth, strokeDasharray });
      })}</g>
    </g>
  </svg>;
}

import type { CommandSpec } from "@quirekit/core";
import { resolveWordDefaultTabInterval } from "../layout/tabs";

/** Largest default interval accepted by the tab dialog, 1584 pt in twips. */
export const maximumWordDefaultTabStopTwips = 31680;

/** Options for the document-wide default tab interval. */
export interface SetWordDefaultTabStopOptions {
  /** Positive integer interval in twips. */
  readonly twips: number;
}

/**
 * Creates the command that changes the document's default tab interval (`w:defaultTabStop`).
 * The value lives in the root `wordSettings` attribute, so ordinary tabs and list markers
 * that fall back to the default grid re-lay out from the next layout pass.
 *
 * @returns Command refusing malformed values and unchanged intervals.
 */
export function createSetWordDefaultTabStopCommand(): CommandSpec {
  return (value) => (context) => {
    const twips = (value as Partial<SetWordDefaultTabStopOptions> | null)?.twips;
    if (typeof twips !== "number" || !Number.isInteger(twips) || twips < 1 || twips > maximumWordDefaultTabStopTwips) return false;
    if (!Object.hasOwn(context.tr.doc.type.attrs, "wordSettings")) return false;
    const current = context.tr.doc.attrs.wordSettings;
    const settings = current && typeof current === "object" ? current as Record<string, unknown> : {};
    if (resolveWordDefaultTabInterval(current) === twips) return false;
    context.tr.setDocAttribute("wordSettings", { ...settings, defaultTabStop: twips });
    context.dispatch?.(context.tr);
    return true;
  };
}

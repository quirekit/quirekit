import { paintQuireStoryGlyphCommands } from "@quirekit/layout/block-flow";
import type { QuireDisplayCommand } from "@quirekit/renderer";
import type { QuireDisplayListOptions, QuireDisplayListOwnerCommandBatch } from "../types";
import type { QuireContentClip } from "./types";

/**
 * Project all paragraphs together, then publish each original owner's commands.
 * Separate projection per paragraph would repeatedly paint the first band.
 * @param commands - Composite page sink.
 * @param options - Frame authorities and optional retained owner sink.
 * @param clip - Boundaries and paint of this drawing occurrence.
 * @param append - Normal layout traversal with per-owner clips.
 */
export function appendDrawingStory(commands: QuireDisplayCommand[], options: QuireDisplayListOptions, clip: QuireContentClip,
  append: (sink: QuireDisplayCommand[], frame: QuireDisplayListOptions) => void): void {
  if (clip.glyphs?.kind !== "warp") {
    append(commands, options);
    return;
  }
  const raw: QuireDisplayCommand[] = [];
  const batches: QuireDisplayListOwnerCommandBatch[] = [];
  const owners = options.ownerCommandCollector;
  append(raw, owners ? { ...options, ownerCommandCollector: { append: batch => { batches.push(batch); } } } : options);
  const projected = paintQuireStoryGlyphCommands(raw, clip.glyphs, clip.rect, clip.outline);
  for (const command of projected) commands.push(command);
  if (!owners) return;

  // The paint rewrite is one-to-one at the outer clip. Preserve identity
  // between retained and composite trees without mutating cached commands.
  const replacements = new Map(raw.map((command, index) => [command, projected[index]!]));
  for (const batch of batches) {
    owners.append({ ...batch, commands: batch.commands.map(command => replacements.get(command) ?? command) });
  }
}

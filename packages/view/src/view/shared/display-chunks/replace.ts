import type { QuireDisplayCommand } from "@quirekit/renderer";

/**
 * Replaces exact command ids at the first previous family slot.
 *
 * @param previousCommands - Current commands in one paint authority.
 * @param replacementCommands - Accepted or preview drawing commands.
 * @param replacedCommandIds - Exact family ids to remove.
 * @returns Commands preserving all unrelated paint order.
 */
export function replaceMountedDrawingPreviewCommands(
  previousCommands: readonly QuireDisplayCommand[],
  replacementCommands: readonly QuireDisplayCommand[],
  replacedCommandIds: ReadonlySet<string>
): readonly QuireDisplayCommand[] {
  return replaceMountedCommandFamily(previousCommands, replacementCommands,
    command => replacedCommandIds.has(command.id), "end");
}

/**
 * Keeps unrelated commands in order and replaces the family at its first slot.
 * @param previous - Retained paint order.
 * @param replacement - New commands for this family.
 * @param owns - Membership test for a retained command.
 * @param fallback - Selections start below existing overlays. New previews paint last.
 * @returns A fresh command list without mutating the retained paint result.
 */
export function replaceMountedCommandFamily(
  previous: readonly QuireDisplayCommand[],
  replacement: readonly QuireDisplayCommand[],
  owns: (command: QuireDisplayCommand) => boolean,
  fallback: "start" | "end"
): readonly QuireDisplayCommand[] {
  const first = previous.findIndex(owns);
  if (first < 0) return fallback === "start" ? replacement.concat(previous) : previous.concat(replacement);
  // No earlier command is in the family. Only the remaining suffix needs filtering.
  const result = previous.slice(0, first).concat(replacement);
  for (let index = first + 1; index < previous.length; index++) {
    const command = previous[index]!;
    if (!owns(command)) result.push(command);
  }
  return result;
}

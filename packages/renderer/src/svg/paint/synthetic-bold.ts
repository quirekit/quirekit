import { resolveQuireSyntheticBold, type QuireSyntheticBoldProbe } from "../../core/font/synthetic-bold";
import type { QuireDisplayCommand, QuireDisplayList, QuireTextPaintCommand } from "../../core/display-list";

/**
 * Synthesizes bold for filled SVG text whose browser bold is not the word-processor bold.
 *
 * Runs on the unscaled command, so the outline width shares the font's local units and
 * follows the text-scale transform with it.
 *
 * @param probe - Scratch-canvas owner and device pixel ratio.
 * @param command - Text-like command without its text-scale transform.
 * @returns The command, or a regular-weight fill-and-stroke copy when bold must be synthesized.
 */
export function emboldenSvgTextCommand<T extends QuireTextPaintCommand>(probe: QuireSyntheticBoldProbe, command: T): T {
  if ((command.paintMode ?? "fill") !== "fill") return command;
  const bold = resolveQuireSyntheticBold(command.font, probe);
  return bold === undefined ? command
    : { ...command, font: bold.font, paintMode: "fill-stroke", strokeStyle: command.fillStyle, lineWidth: bold.lineWidth };
}

/**
 * Applies synthesized bold to every text command of a display list, including those inside clips.
 *
 * @param displayList - Display list about to be serialized.
 * @param probe - Scratch-canvas owner and device pixel ratio.
 * @returns Display list whose bold text without a bold face carries the word-processor outline.
 */
export function emboldenSvgDisplayList(displayList: QuireDisplayList, probe: QuireSyntheticBoldProbe): QuireDisplayList {
  /** @param command - Command to rewrite. @returns Rewritten command. */
  const visit = (command: QuireDisplayCommand): QuireDisplayCommand => {
    if (command.kind === "clip") return { ...command, commands: command.commands.map(visit) };
    return command.kind === "text" || command.kind === "glyph-run" ? emboldenSvgTextCommand(probe, command) : command;
  };
  return { ...displayList, commands: displayList.commands.map(visit) };
}

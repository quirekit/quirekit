import type { QuireTextMeasurer } from "@quirekit/layout/text";
import type { QuireDisplayCommand, QuireDisplayList, QuireTextCommand } from "@quirekit/renderer";

/** Size ratio browsers use for synthesized small capitals (Chromium, WebKit). */
const smallCapsScale = 0.7;
const smallCapsToken = /(^|\s)small-caps(?=\s)/u;

/**
 * Spells synthesized small capitals out for fixed-layout writers, which draw a font shorthand's family, size and
 * posture but not `font-variant`. Each small-caps text command becomes runs of capitals at full size and of
 * lowercase letters drawn as capitals at the browser's reduced size, placed at the prefix widths the canvas measured
 * for the original command, so exports match the page.
 *
 * @param list - Page content display list.
 * @param measurer - The measurement authority layout used.
 * @returns The list, or a copy with small-caps text split into plain text runs.
 */
export function expandClassicEditorSmallCaps(list: QuireDisplayList, measurer: QuireTextMeasurer): QuireDisplayList {
  let changed = false;
  const expand = (commands: readonly QuireDisplayCommand[]): readonly QuireDisplayCommand[] => commands.flatMap((command): readonly QuireDisplayCommand[] => {
    if (command.kind === "clip") {
      const inner = expand(command.commands);
      return inner === command.commands ? [command] : [{ ...command, commands: inner }];
    }
    if (command.kind !== "text" || !smallCapsToken.test(command.font)) return [command];
    changed = true;
    return splitSmallCaps(command, measurer);
  });
  const commands = expand(list.commands);
  return changed ? Object.freeze({ ...list, commands }) : list;
}

/**
 * @param command - Text command whose font asks for small capitals.
 * @param measurer - The measurement authority layout used.
 * @returns Plain text commands covering the same advance.
 */
function splitSmallCaps(command: QuireTextCommand, measurer: QuireTextMeasurer): readonly QuireTextCommand[] {
  const base = command.font.replace(smallCapsToken, "$1").replace(/\s+/gu, " ").trim();
  const size = /(\d+(?:\.\d+)?)px/u.exec(base);
  const characters = Array.from(command.text);
  const lower = characters.map(character => character.toUpperCase() !== character);
  if (size === null || !lower.includes(true)) return [{ ...command, font: base }];
  const reduced = base.replace(size[0], `${Number(size[1]) * smallCapsScale}px`);
  const scale = command.horizontalScale ?? 1, spacing = command.letterSpacing ?? 0;
  // Offsets follow the canvas: the measured small-caps prefix, scaled, plus tracking after every preceding scalar.
  // Without kerning every scalar keeps its own advance.
  const offset = (count: number) => (command.kerning === false ? characters.slice(0, count) : [characters.slice(0, count).join("")])
    .reduce((width, text) => width + measurer.measureText(text, command.font).width, 0) * scale + spacing * count;
  const exactRange = command.range !== undefined && command.range.to - command.range.from === command.text.length;
  const pieces: QuireTextCommand[] = [];
  let start = 0, unit = 0;
  for (let end = 1; end <= characters.length; end += 1) {
    if (end < characters.length && lower[end] === lower[start]) continue;
    const text = characters.slice(start, end).join(""), from = start === 0 ? 0 : offset(start);
    const to = end === characters.length ? command.rect.width : offset(end);
    const { trailingSpacing: _trailing, ...rest } = command;
    pieces.push({
      ...rest,
      ...(end === characters.length && command.trailingSpacing !== undefined ? { trailingSpacing: command.trailingSpacing } : {}),
      id: `${command.id}:caps${pieces.length}`,
      text: lower[start] ? text.toUpperCase() : text,
      font: lower[start] ? reduced : base,
      rect: { ...command.rect, x: command.rect.x + from, width: Math.max(to - from, 0) },
      origin: { ...command.origin, x: command.origin.x + from },
      ...(exactRange ? { range: { from: command.range!.from + unit, to: command.range!.from + unit + text.length } } : {})
    });
    unit += text.length;
    start = end;
  }
  return pieces;
}

import { invalid } from "./validation.ts";
import type { Box, DrawStep } from "./types.ts";
import { label, line } from "./elements.ts";

/** @param lines - Nonempty Mermaid statements. @returns Ordered participants and messages. */
function sequence(lines: string[]) {
  const names = new Map<string, string>();
  const events: { from: string; to: string; text: string; kind: string }[] = [];
  for (const raw of lines) {
    const row = raw.trim();
    const declared = /^(?:participant|actor)\s+([\p{L}\p{N}_]+)(?:\s+as\s+(.+))?$/u.exec(row);
    if (declared) {
      const id = declared[1]!;
      if (names.has(id)) invalid("Declare each Mermaid participant once, before its first use.");
      names.set(id, declared[2] ?? id);
      continue;
    }
    const note = /^note\s+over\s+([\p{L}\p{N}_]+)(?:\s*,\s*([\p{L}\p{N}_]+))?\s*:\s*(.+)$/iu.exec(row);
    const message = /^([\p{L}\p{N}_]+)\s*(--?>>?)\s*([\p{L}\p{N}_]+)\s*:\s*(.+)$/u.exec(row);
    if (!note && !message) invalid("Use Mermaid participant, Note over, ->, -->, ->> or -->> statements.");
    const from = (note?.[1] ?? message?.[1])!;
    const to = (note?.[2] ?? message?.[3] ?? from);
    const text = (note?.[3] ?? message?.[4])!.trim();
    if (!text || (!note && from === to)) invalid("Use labeled Mermaid messages between distinct participants.");
    for (const id of [from, to]) if (!names.has(id)) names.set(id, id);
    events.push({ from, to, text, kind: message?.[2] ?? "note" });
  }
  if (!events.length || names.size > 16 || events.length > 64) invalid("Use 1–64 Mermaid events and at most 16 participants.");
  return { names, events };
}

/** @param steps - Ordered drawing operations. @param box - Pixel bounds. @param lines - Sequence statements after the header. */
export function addSequence(steps: DrawStep[], box: Box, lines: string[]) {
  const { names, events } = sequence(lines);
  const dx = box.width / names.size;
  const dy = (box.height - 58) / events.length;
  if (dx < 80 || dy < 39) invalid("Increase Mermaid bounds or split the sequence.");
  const centers = new Map<string, number>();
  for (const [i, [id, name]] of [...names].entries()) {
    const x = box.x + dx * (i + 0.5);
    centers.set(id, x);
    const width = Math.min(dx - 18, 230);
    label(steps, { x: x - width / 2, y: box.y, width, height: 48 }, "Mermaid participant " + id, name, "#234571", "#FFFFFF", 16, true);
    line(steps, "Mermaid lifeline " + id, [x, box.y + 48], [x, box.y + box.height], "#ACBED6", true);
  }
  for (const [i, event] of events.entries()) {
    const from = centers.get(event.from)!, to = centers.get(event.to)!;
    const center = (from + to) / 2, span = Math.abs(to - from);
    const name = "Mermaid event " + (i + 1);
    const y = box.y + 58 + (i + 0.5) * dy;
    if (event.kind === "note") {
      const width = Math.min(460, span + dx - 18);
      label(steps, { x: center - width / 2, y: y - 17, width, height: 34 }, name, event.text, "#FFF1D0", "#69420D");
      continue;
    }
    line(steps, name, [from, y + 15], [to, y + 15], "#325A90", event.kind.startsWith("--"), event.kind.endsWith(">>"));
    const width = Math.min(450, span - 8);
    label(steps, { x: center - width / 2, y: y - 18, width, height: 30 }, name + " label", event.text, "#FFFFFF");
  }
}

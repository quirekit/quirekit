import { createItem, stroke, withLabel } from "../../plugin";
import type { Item } from "../../plugin";
import { v4 as uuid } from "uuid";

/** @param lines - Trimmed statements after sequenceDiagram.
 * @returns Native participant lanes and messages, deferring nested control flow to the complete renderer. */
export function sequence(lines: string[]): Item[] | undefined {
  const names = new Map<string, string>();
  const messages: { from: string; to: string; dashed: boolean; head: boolean; label: string }[] = [];
  for (const line of lines) {
    const person = /^(?:actor|participant)\s+([^\s:]+)(?:\s+as\s+(.+))?$/i.exec(line);
    if (person) {
      names.set(person[1]!, person[2] ?? person[1]!);
      continue;
    }
    const message = /^([\p{L}\p{N}_.-]+?)\s*(-{1,2}>{1,2})\s*([\p{L}\p{N}_.-]+)\s*:\s*(.+)$/u.exec(line);
    if (!message) return;
    const from = message[1]!,
      to = message[3]!;
    for (const name of [from, to]) if (!names.has(name)) names.set(name, name);
    messages.push({
      from,
      to,
      dashed: message[2]!.startsWith("--"),
      head: message[2]!.endsWith(">>"),
      label: message[4]!.replace(/<br\s*\/?>/gi, "\n")
    });
  }
  if (!names.size || names.size > 48) return;
  const lanes = new Map<string, number>(),
    items: Item[] = [];
  const width = Math.min(460, Math.max(180, ...[...names.values()].map((s) => s.length * 20 + 28)));
  const height = Math.max(84, ...[...names.values()].map((s) => Math.ceil((s.length * 20) / (width - 24)) * 28 + 24));
  let y = height + 66;
  const spacing = width + 136;
  for (const name of names.keys()) lanes.set(name, lanes.size * spacing);
  for (const message of messages) {
    const x = lanes.get(message.from)!,
      end = lanes.get(message.to)!;
    const loop = x === end;
    const points = loop
      ? [
          { x, y },
          { x: x + 154, y },
          { x: x + 154, y: y + 64 },
          { x, y: y + 64 }
        ]
      : [
          { x, y },
          { x: end, y }
        ];
    const line = stroke(
      { ...createItem(message.head ? "arrow" : "line", { x, y }), strokeStyle: message.dashed ? "dashed" : "solid" },
      points
    );
    const parts = withLabel(line, message.label);
    items.push(...parts);
    y += Math.max(86, parts[1].height + 48) + (loop ? 64 : 0);
  }
  // Each header and its lifeline move as a unit. Individual messages keep independent editable vertices.
  for (const [key, x] of lanes) {
    const groupIds = [uuid()];
    const line = stroke(
      { ...createItem("line", { x, y: height }), groupIds, strokeStyle: "dashed", strokeWidth: 1, strokeColor: "#8a97ad" },
      [
        { x, y: height },
        { x, y: y - 18 }
      ]
    );
    const header = { ...createItem("rectangle", { x: x - width / 2, y: 0 }), width, height, groupIds, backgroundColor: "#e3ebff" };
    items.unshift(line, ...withLabel(header, names.get(key)!).map((item) => ({ ...item, groupIds })));
  }
  return items;
}

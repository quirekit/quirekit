import type { Color } from "../../internal/drawingml/color.ts";
import { invalid } from "./validation.ts";
import type { Box, DrawStep } from "./types.ts";
import { label, line } from "./elements.ts";

const day = 86400000;

/** @param value - Integer UTC day. @returns ISO calendar date, independent of local time and DST. */
function iso(value: number) {
  return new Date(value * day).toISOString().slice(0, 10);
}

/** @param value - Date literal in the supported Mermaid date format. @returns UTC day. */
function date(value: string) {
  const n = Date.parse(value + "T00:00:00Z") / day;
  if (!/^\d{4}-\d\d-\d\d$/u.test(value) || !Number.isFinite(n) || iso(n) !== value)
    invalid("Use a real YYYY-MM-DD date in the Mermaid Gantt chart.");
  return n;
}

/** @param lines - Local Gantt directives. @returns Tasks in source order with inclusive starts and exclusive ends. */
function schedule(lines: string[]) {
  let title = "", section = "";
  const ends = new Map<string, number>();
  const tasks: { text: string; section: string; start: number; end: number; color: Color }[] = [];
  for (const raw of lines) {
    const row = raw.trim();
    if (/^dateFormat\s+YYYY-MM-DD$/u.test(row)) continue;
    if (row.startsWith("title ") && !title) {
      title = row.slice(6).trim();
      continue;
    }
    if (row.startsWith("section ")) {
      section = row.slice(8).trim();
      continue;
    }
    const parts = /^([^:]+):\s*(.+)$/u.exec(row);
    if (!parts) invalid("Use Mermaid tasks with a date or a previous task reference and a duration in days.");
    const data = parts[2]!.split(",").map(field => field.trim());
    const tags = new Set<string>();
    while (data.length && ["active", "crit", "done"].includes(data[0]!)) tags.add(data.shift()!);
    const id = data.length === 3 ? data.shift() : undefined;
    if (data.length !== 2 || (id !== undefined && (!/^[\p{L}\p{N}_-]+$/u.test(id) || ends.has(id))))
      invalid("Use unique Mermaid task IDs and a start and end for every task.");
    const after = /^after\s+(.+)$/u.exec(data[0]!);
    const start = after ? ends.get(after[1]!) : date(data[0]!);
    if (start === undefined) invalid("Mermaid after must reference a previously declared task ID.");
    const days = /^(\d+)d$/u.exec(data[1]!);
    const end = days ? start + Number(days[1]) : date(data[1]!);
    if (!(end > start && end <= date("9999-12-31"))) invalid("Use a positive Mermaid duration ending no later than 9999-12-31.");
    if (id) ends.set(id, end);
    const color = tags.has("crit") ? "#C4503F" : tags.has("done") ? "#178375" : tags.has("active") ? "#3159C9" : "#7296CD";
    tasks.push({ text: parts[1]!.trim(), section, start, end, color });
  }
  if (!tasks.length || tasks.length > 64) invalid("Use 1–64 tasks in a Mermaid Gantt chart.");
  return { tasks, title };
}

/** @param steps - Ordered drawing operations. @param box - Pixel bounds. @param lines - Gantt statements. */
export function addGantt(steps: DrawStep[], box: Box, lines: string[]) {
  const { tasks, title } = schedule(lines);
  const start = Math.min(...tasks.map(t => t.start)), end = Math.max(...tasks.map(t => t.end));
  const sectioned = tasks.some(t => t.section);
  const left = box.x + box.width * (sectioned ? 0.35 : 0.24);
  const right = box.x + box.width - 140;
  const top = box.y + (title ? 96 : 50);
  const dy = Math.min(84, (box.y + box.height - top) / tasks.length);
  if (right - left < 110 || dy < 34) invalid("Increase Mermaid Gantt bounds or use fewer tasks.");
  if (title) label(steps, { x: box.x, y: box.y, width: box.width, height: 46 }, "Mermaid title", title, undefined, "#152D50", 21, true);
  for (const [x, value] of [[left, start], [right, end]] as const) {
    line(steps, "Mermaid boundary", [x, top - 5], [x, top + dy * tasks.length], "#AABBD1", true);
    label(steps, { x: x - 60, y: top - 40, width: 120, height: 28 }, "Mermaid date", iso(value), undefined, "#385274", 12);
  }
  const unit = (right - left) / (end - start);
  for (const [i, task] of tasks.entries()) {
    const cy = top + dy * (i + 0.5);
    const y = cy - 16, height = 32;
    const x = box.x + (sectioned ? box.width * 0.134 : 0);
    if (task.section && task.section !== tasks[i - 1]?.section)
      label(steps, { x: box.x, y, width: x - box.x, height }, "Mermaid section", task.section, "#EAF0FA", "#234571", 13, true);
    label(steps, { x, y, width: left - x, height }, "Mermaid name " + i, task.text, undefined, "#203858", 14, true);
    label(steps, { x: left, y: cy - 9, width: right - left, height: 18 }, "Mermaid track", "", "#EDF2F9");
    const width = (task.end - task.start) * unit;
    if (width < 1) invalid("Mermaid task is narrower than one pixel. Reduce the date range.");
    label(steps, { x: left + (task.start - start) * unit, y: cy - 11, width, height: 22 }, "Mermaid task " + i, "", task.color);
    label(steps, { x: right + 8, y, width: 132, height }, "Mermaid finish " + i, iso(task.end), undefined, "#435876", 12);
  }
}

import { readRecord, readText } from "../model/validation";
import type { MindMapAnchorSide, MindMapAnnotation, MindMapRelationControl } from "./types";

/** @param input - Untrusted object list. @param topics - Complete topic identity set. @returns Detached validated annotations. */
export function readMindMapAnnotations(input: unknown, topics: ReadonlySet<string>): readonly MindMapAnnotation[] {
  if (!Array.isArray(input) || input.length > 500) throw new TypeError("annotations: expected bounded array");
  const ids = new Set<string>(); let references = 0;
  return Object.freeze(Array.from(input, candidate => {
    const data = readRecord(candidate, ["id", "kind", "text", "color", "from", "to", "fromSide", "toSide", "controls", "topicIds"], "annotation");
    if (typeof data.id !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(data.id) || ids.has(data.id)) throw new TypeError("annotation.id: invalid or duplicate");
    ids.add(data.id);
    const text = readText(data.text, "annotation.text");
    if (text.length > 160) throw new RangeError("annotation.text: caption budget exceeded");
    if (data.color !== undefined && (typeof data.color !== "string" || !/^#[\da-f]{6}$/iu.test(data.color))) throw new TypeError("annotation.color: invalid color");
    const common = { id: data.id, text, ...(typeof data.color === "string" ? { color: data.color.toLowerCase() } : {}) };
    /** @param id - Untrusted reference. @returns Checked existing identity. */
    function topic(id: unknown): string {
      if (++references > 10000 || typeof id !== "string" || !topics.has(id)) throw new TypeError("annotation: missing topic or reference budget exceeded");
      return id;
    }
    if (data.kind === "relation") {
      if (Object.hasOwn(data, "topicIds") || data.from === data.to) throw new TypeError("annotation: invalid relation endpoints");
      return Object.freeze({ ...common, kind: "relation" as const, from: topic(data.from), to: topic(data.to),
        ...side(data.fromSide, "fromSide"), ...side(data.toSide, "toSide"), ...controls(data.controls) });
    }
    if (!["summary", "boundary"].includes(data.kind as string) || ["from", "to", "fromSide", "toSide", "controls"].some(key => Object.hasOwn(data, key))
      || !Array.isArray(data.topicIds) || !data.topicIds.length || data.topicIds.length > 10000) throw new TypeError("annotation: invalid group");
    const topicIds = data.topicIds.map(topic);
    if (new Set(topicIds).size !== topicIds.length) throw new TypeError("annotation: duplicate member");
    return Object.freeze({ ...common, kind: data.kind as "summary" | "boundary", topicIds: Object.freeze(topicIds) });
  }));
}

/** @param value - Untrusted side. @param key - Field name. @returns The field, or nothing when absent. */
function side(value: unknown, key: "fromSide" | "toSide"): Partial<Record<typeof key, MindMapAnchorSide>> {
  if (value === undefined) return {};
  if (!["top", "right", "bottom", "left"].includes(value as string)) throw new TypeError(`annotation.${key}: invalid side`);
  return { [key]: value as MindMapAnchorSide };
}

/** @param value - Untrusted handle pair. @returns The field, or nothing when absent. */
function controls(value: unknown): { controls?: readonly [MindMapRelationControl, MindMapRelationControl] } {
  if (value === undefined) return {};
  if (!Array.isArray(value) || value.length !== 2) throw new TypeError("annotation.controls: expected two handles");
  const pair = value.map((handle, index) => {
    const point = readRecord(handle, ["x", "y"], `annotation.controls[${index}]`);
    if (![point.x, point.y].every(n => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 100000)) throw new TypeError("annotation.controls: invalid offset");
    return Object.freeze({ x: point.x as number, y: point.y as number });
  });
  return { controls: Object.freeze(pair) as unknown as readonly [MindMapRelationControl, MindMapRelationControl] };
}

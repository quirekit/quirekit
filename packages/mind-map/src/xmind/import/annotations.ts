import type { MindMapAnchorSide, MindMapAnnotation, MindMapRelation, MindMapRelationControl } from "../../annotations/types";
import type { XmindCanvas, XmindContext } from "../types";
import { readText } from "../../model/validation";
import { clipMindMapText } from "../../model/clip";
import { reportXmind, reportXmindFields, xmindArray, xmindRecord } from "../reading";
import { readXmindStyle } from "./style";

/** @param value - Optional literal caption. @param path - Source field. @param context - Difference budget. @returns Portable caption. */
function caption(value: unknown, path: string, context: XmindContext): string {
  const text = value === undefined ? "" : readText(value, path);
  if (text.length > 160) reportXmind(context, "fallback", path, "Annotation caption reduced to the portable length.");
  return clipMindMapText(text, 160);
}

/** @param sheet - Source sheet. @param canvas - Complete identity mapping. @param context - Difference budget. @param path - Sheet location. @returns Semantic relations and sibling groups. */
export function readXmindAnnotations(sheet: Record<string, unknown>, canvas: XmindCanvas, context: XmindContext, path: string): readonly MindMapAnnotation[] {
  const result: MindMapAnnotation[] = [];
  if (sheet.relationships !== undefined) for (const [index, value] of xmindArray(sheet.relationships, `${path}.relationships`).entries()) {
    const location = `${path}.relationships[${index}]`, relation = xmindRecord(value, location);
    reportXmindFields(relation, ["id", "class", "title", "end1Id", "end2Id", "style", "controlPoints", "lineEndPoints"], location, context);
    const from = typeof relation.end1Id === "string" ? canvas.ids.get(relation.end1Id) : undefined, to = typeof relation.end2Id === "string" ? canvas.ids.get(relation.end2Id) : undefined;
    if (!from || !to || from === to) { reportXmind(context, "unsupported-field", location, "Relationship endpoints do not resolve to two distinct topics."); continue; }
    const color = readXmindStyle(relation.style, `${location}.style`, context).lineColor ?? canvas.theme.get("relationship")?.lineColor;
    result.push({ kind: "relation", id: `annotation-${result.length + 1}`, from, to, text: caption(relation.title, `${location}.title`, context), ...(color ? { color } : {}),
      ...relationShape(relation, location, context) });
  }
  for (const owner of canvas.groups) for (const kind of ["boundary", "summary"] as const) {
    const field = kind === "boundary" ? "boundaries" : "summaries";
    const groups = owner.source[field] === undefined ? [] : xmindArray(owner.source[field], `${owner.path}.${field}`);
    const children = owner.source.children === undefined ? {} : xmindRecord(owner.source.children, `${owner.path}.children`);
    const summaries = children.summary === undefined ? [] : xmindArray(children.summary, `${owner.path}.children.summary`);
    const used = new Set<unknown>();
    for (const [index, value] of groups.entries()) {
      const location = `${owner.path}.${field}[${index}]`, group = xmindRecord(value, location);
      reportXmindFields(group, ["id", "title", "range", "style", ...(kind === "summary" ? ["topicId"] : [])], location, context);
      const range = typeof group.range === "string" ? /^\((\d+),(\d+)\)$/u.exec(group.range) : null;
      const start = Number(range?.[1]), end = Number(range?.[2]);
      if (!range || start > end || end >= owner.node.children.length) {
        reportXmind(context, "unsupported-field", location, "Group range is outside the attached siblings."); continue;
      }
      let title = group.title;
      if (kind === "summary") {
        const topic = summaries.find(value => xmindRecord(value, "summaryTopic").id === group.topicId);
        if (!topic) { reportXmind(context, "unsupported-field", location, "Summary topic reference is missing."); continue; }
        const summary = xmindRecord(topic, "summaryTopic"); used.add(topic); title = summary.title;
        reportXmindFields(summary, ["id", "class", "title"], `${owner.path}.children.summary`, context);
      }
      const color = readXmindStyle(group.style, `${location}.style`, context).lineColor ?? canvas.theme.get(kind)?.lineColor;
      result.push({ kind, id: `annotation-${result.length + 1}`, topicIds: owner.node.children.slice(start, end + 1).map(node => node.id),
        text: caption(title, `${location}.title`, context), ...(color ? { color } : {}) });
    }
    if (kind === "summary") for (const topic of summaries) if (!used.has(topic)) reportXmind(context, "unsupported-field", `${owner.path}.children.summary`, "An unreferenced summary topic is not represented.");
  }
  return result;
}

/** @param value - Untrusted point. @returns Finite offset, or undefined. */
function xmindOffset(value: unknown): MindMapRelationControl | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { x, y } = value as Record<string, unknown>;
  return typeof x === "number" && typeof y === "number" && Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= 100000 && Math.abs(y) <= 100000
    ? { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 } : undefined;
}

/**
 * Edge of an XMind line end, given as an offset from the topic centre. XMind writes edge midpoints or
 * free border points; without the topic size, a mostly vertical offset (topics are wider than tall)
 * means the top or bottom edge.
 * @param value - Untrusted end point. @returns Nearest edge, or undefined.
 */
function xmindSide(value: unknown): MindMapAnchorSide | undefined {
  const point = xmindOffset(value);
  if (!point || point.x === 0 && point.y === 0) return undefined;
  return Math.abs(point.y) * 3 >= Math.abs(point.x) ? (point.y < 0 ? "top" : "bottom") : (point.x < 0 ? "left" : "right");
}

/**
 * Reads a relationship's curve: both handles, offsets from their own topic centres as in the canonical
 * model, and the edges its ends attach to.
 * @param relation - Source relationship. @param location - Its path. @param context - Difference budget.
 * @returns Canonical shape fields, empty when XMind routes the curve itself.
 */
function relationShape(relation: Record<string, unknown>, location: string, context: XmindContext): Pick<MindMapRelation, "controls" | "fromSide" | "toSide"> {
  const result: { -readonly [K in "controls" | "fromSide" | "toSide"]?: MindMapRelation[K] } = {};
  if (relation.controlPoints !== undefined) {
    const points = xmindRecord(relation.controlPoints, `${location}.controlPoints`);
    const start = xmindOffset(points[0] ?? points["0"]), end = xmindOffset(points[1] ?? points["1"]);
    if (start && end) result.controls = [start, end];
    else reportXmind(context, "fallback", `${location}.controlPoints`, "Relationship curve with a single handle is routed automatically.");
  }
  if (relation.lineEndPoints !== undefined) {
    const ends = xmindRecord(relation.lineEndPoints, `${location}.lineEndPoints`);
    const fromSide = xmindSide(ends[0] ?? ends["0"]), toSide = xmindSide(ends[1] ?? ends["1"]);
    if (fromSide) result.fromSide = fromSide;
    if (toSide) result.toSide = toSide;
  }
  return result;
}

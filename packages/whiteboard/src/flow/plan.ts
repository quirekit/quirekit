import { whiteboardDiagramItems } from "../diagram/read";
import type { WhiteboardDiagramEdge, WhiteboardDiagramNode, WhiteboardDiagramPatch } from "../diagram/types";
import type { WhiteboardScene } from "../types";
import { whiteboardRecord } from "../validation";
import type { WhiteboardFlowRequest, WhiteboardFlowRow } from "./types";

/** @param key - Source key. @returns Stable page-local node ID. */
export const whiteboardFlowNodeId = (key: string): string => `flow:n:${key}`;

/** @param rows - One complete snapshot. @returns Managed labels and endpoints in source order. */
function graph(rows: readonly WhiteboardFlowRow[]) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 100) throw new Error("流程需要 1 到 100 个步骤");
  const nodes = new Map<string, string>(), edges = new Map<string, WhiteboardDiagramEdge>();
  for (const row of rows) {
    if (!whiteboardRecord(row) || Object.keys(row).some(k => !["key", "label", "next", "conditions"].includes(k))
      || typeof row.key !== "string" || !row.key.trim() || row.key.length > 60 || row.key.includes(":")
      || typeof row.label !== "string" || !row.label.trim() || row.label.length > 2000
      || (row.next !== undefined && !Array.isArray(row.next))) throw new Error("流程步骤的编号、文字或后续步骤无效");
    if (row.conditions !== undefined && (!Array.isArray(row.conditions) || row.conditions.length !== (row.next?.length ?? 0)
      || row.conditions.some(v => typeof v !== "string" || v.length > 200))) throw new Error("分支条件需与后续步骤一一对应");
    const id = whiteboardFlowNodeId(row.key);
    if (nodes.has(id)) throw new Error(`流程编号重复：${row.key}`);
    nodes.set(id, row.label);
  }
  for (const row of rows) for (const [i,key] of (row.next ?? []).entries()) {
    if (typeof key !== "string" || row.key === key || !nodes.has(whiteboardFlowNodeId(key))) throw new Error(`请检查 ${row.key} 的后续步骤`);
    const id = `flow:e:${row.key}:${key}`;
    if (edges.has(id) || edges.size >= 200) throw new Error("流程连线重复或超过 200 条");
    edges.set(id, { id, from: whiteboardFlowNodeId(row.key), to: whiteboardFlowNodeId(key), ...(row.conditions && { label: row.conditions[i]! }) });
  }
  return { nodes, edges };
}

/**
 * Compare the managed fields only. An empty plan must not create a version.
 * @param scene - Current page including manual additions.
 * @param request - Snapshots from the same source and page.
 * @returns A normal diagram patch or null when already synchronized.
 */
export function planWhiteboardFlow(scene: WhiteboardScene, request: WhiteboardFlowRequest): WhiteboardDiagramPatch | null {
  const direction = request.direction ?? "right";
  if (Object.keys(request).some(k => !["rows", "previous", "direction"].includes(k))
    || (request.direction !== undefined && request.direction !== "right" && request.direction !== "down")) throw new Error("无效的流程参数");
  const next = graph(request.rows), old = request.previous === undefined ? undefined : graph(request.previous);
  const items = new Map(whiteboardDiagramItems(scene).map(item => [item.id, item]));
  const occupied = new Set(scene.elements.map(item => item.id));
  const nodes: WhiteboardDiagramNode[] = [], edges: WhiteboardDiagramEdge[] = [], remove: string[] = [], ids: string[] = [];

  // Never adopt a lookalike or recreate a step deleted by a person.
  for (const [id, label] of old?.nodes ?? []) {
    const item = items.get(id);
    if (item?.properties.type !== "rectangle" || item.properties.kind ||
      (item.label !== label && (!next.nodes.has(id) || item.label !== next.nodes.get(id)))) throw new Error(`流程步骤 ${id} 已被手动修改或删除`);
    if (!next.nodes.has(id)) remove.push(id);
  }
  for (const [id, edge] of old?.edges ?? []) {
    const item = items.get(id);
    if (item?.properties.from !== edge.from || item.properties.to !== edge.to) throw new Error(`流程连线 ${id} 已被手动修改或删除`);
    const updated = next.edges.get(id);
    const label = item.label ?? "";
    if ((edge.label !== undefined || updated?.label !== undefined) && label !== (edge.label ?? "") && label !== (updated?.label ?? ""))
      throw new Error(`流程连线 ${id} 的条件已被手动修改`);
    if (updated && (edge.label !== undefined || updated.label !== undefined) && label !== (updated.label ?? ""))
      edges.push({ ...updated, label: updated.label ?? "" });
    if (!updated) {
      if (item.label && edge.label === undefined) throw new Error(`流程连线 ${id} 上有手动标注`);
      remove.push(id);
    }
  }
  // A regular diagram removal cascades to all incident arrows. Block it if a
  // user-created arrow would disappear with one of our nodes.
  const removed = new Set(remove);
  for (const { id, properties } of items.values()) {
    if (!removed.has(id) && [properties.from, properties.to].some(end => typeof end === "string" && removed.has(end)))
      throw new Error(`请先处理关联的手动连线 ${id}`);
  }
  for (const [id, label] of next.nodes) {
    if (!old?.nodes.has(id)) {
      if (occupied.has(id) || occupied.has(id + ":label")) throw new Error(`流程编号已被占用：${id}`);
      ids.push(id);
    }
    if (items.get(id)?.label !== label) nodes.push({ id, label });
  }
  for (const [id, edge] of next.edges) if (!old?.edges.has(id)) {
    if (occupied.has(id)) throw new Error(`流程编号已被占用：${id}`);
    edges.push(edge);
  }
  if (!nodes.length && !edges.length && !remove.length) return null;
  return { ...(nodes.length && { nodes }), ...(edges.length && { edges }), ...(remove.length && { remove }),
    ...(ids.length && { layout: { ids, direction } }) };
}

import { whiteboardDiagramItems } from "../diagram/read";
import type { WhiteboardScene } from "../types";
import { whiteboardRecord } from "../validation";
import type { WhiteboardFlowEdge, WhiteboardFlowIssue, WhiteboardFlowItem, WhiteboardFlowReport } from "./types";

type Element = WhiteboardScene["elements"][number];
const roles: Record<string, string> = { rectangle: "activity", diamond: "decision", ellipse: "event",
  text: "text", freedraw: "ink", frame: "frame" };

/** @param mark - Unmodified page mark. @returns Conservative ink candidate, without interpreting erased strokes. */
function ink(mark: Element): string {
  const data = mark.customData;
  if (mark.angle || (whiteboardRecord(data) && ("quirekitInkMask" in data || "quirekitExtensionBrush" in data))) return "ink";
  const p = mark.points;
  if (!Array.isArray(p) || p.length < 2 || !p.every(v => Array.isArray(v) && v.length >= 2)) return "ink";
  const a = p[0], b = p.at(-1), dx = b[0]-a[0], dy = b[1]-a[1], length = Math.hypot(dx, dy);
  if (length >= 12 && p.every(v => Math.abs((v[0]-a[0])*dy - (v[1]-a[1])*dx) <= length*(1+length*0.05))) return "line";
  const size = Math.min(Number(mark.width), Number(mark.height));
  return p.length >= 5 && size >= 12 && length < size * 0.2 ? "outline" : "ink";
}

/** @param scene - One page, in scene coordinates. @param previous - Prior report. @returns Semantic graph and review findings, in stable page order. */
export function analyzeWhiteboardFlow(scene: WhiteboardScene, previous?: WhiteboardFlowReport): WhiteboardFlowReport {
  const raw = new Map(scene.elements.map(e => [String(e.id), e]));
  const nodes: WhiteboardFlowItem[] = [], edges: WhiteboardFlowEdge[] = [], issues: WhiteboardFlowIssue[] = [];
  const connectors: Element[] = [], boxes: Element[] = [];
  const labels = new Map<string, string>();
  for (const { id, properties, label } of whiteboardDiagramItems(scene)) {
    const e = raw.get(id)!, type = String(e.type);
    const role = type === "freedraw" ? ink(e) : properties.kind === "note" ? "note" : roles[type];
    if (type === "arrow" || type === "line" || role === "line") {
      connectors.push(e); labels.set(id, label ?? ""); continue;
    }
    if (!role || typeof role !== "string") continue;
    if (["activity","decision","event","outline","note"].includes(role) && !e.angle) boxes.push(e);
    const groups = Array.isArray(e.groupIds) ? e.groupIds.filter(g => typeof g === "string") : [];
    nodes.push({ id, role, label: label ?? (role === "frame" && typeof e.name === "string" ? e.name : ""),
      frame: typeof e.frameId === "string" ? e.frameId : null, groups });
  }
  // Bound endpoints outrank guesses. Ambiguous approaches never become connections.
  const ids = new Set(nodes.map(n => n.id));
  for (const e of connectors) {
    const id = String(e.id);
    let inferred = e.type !== "arrow";
    /** @param first - Whether to inspect the start. @returns Bound or uniquely adjacent element. */
    function end(first: boolean): string | null {
      const ref = e[first ? "startBinding" : "endBinding"];
      if (whiteboardRecord(ref) && typeof ref.elementId === "string") return ids.has(ref.elementId) ? ref.elementId : null;
      const point = Array.isArray(e.points) && e.points.at(first ? 0 : -1);
      if (e.angle || !Array.isArray(point) || boxes.length * connectors.length > 250000) return null;
      const x = Number(e.x ?? 0) + Number(point[0]), y = Number(e.y ?? 0) + Number(point[1]);
      const candidates = boxes.filter(n => x >= Number(n.x)-16 && x <= Number(n.x)+Number(n.width)+16
        && y >= Number(n.y)-16 && y <= Number(n.y)+Number(n.height)+16);
      if (candidates.length !== 1) return null;
      inferred = true;
      return String(candidates[0]!.id);
    }
    const from = end(true), to = end(false);
    edges.push({ id, from, to, label: labels.get(id)!, inferred });
  }
  const incoming = new Set<string>(), out = new Map<string, WhiteboardFlowEdge[]>();
  const neighbors = new Map<string, string[]>();
  for (const e of edges) {
    if (!e.from || !e.to) { issues.push({ code: "dangling", id: e.id }); continue; }
    if (e.inferred) issues.push({ code: "inferred", id: e.id });
    for (const [a,b] of [[e.from, e.to], [e.to, e.from]] as const) {
      const adjacent = neighbors.get(a) ?? [];
      adjacent.push(b);
      neighbors.set(a, adjacent);
    }
    incoming.add(e.to);
    const list = out.get(e.from) ?? []; list.push(e); out.set(e.from, list);
  }
  // Iterative traversal keeps deeply nested diagrams off the JS call stack.
  const starts: string[] = [], ends: string[] = [], done = new Set<string>(), path = new Set<string>();
  for (const { id, role, label } of nodes) {
    if (role === "frame") continue;
    if (role === "ink" || role === "outline") issues.push({ code: "unreadable", id });
    else if (!label.trim()) issues.push({ code: "unnamed", id });
    const next = out.get(id) ?? [];
    if (!incoming.has(id)) starts.push(id);
    if (!next.length) ends.push(id);
    if (!incoming.has(id) && !next.length) issues.push({ code: "isolated", id });
    if (next.length > 1 && next.some(e => !e.label.trim())) issues.push({ code: "condition", id });
    const pending: [string, boolean][] = [[id,false]];
    while (pending.length) {
      const [key, exit] = pending.pop()!;
      if (exit) { path.delete(key); done.add(key); continue; }
      if (done.has(key)) continue;
      if (path.has(key)) { issues.push({ code: "cycle", id: key }); continue; }
      path.add(key); pending.push([key,true]);
      for (const e of out.get(key) ?? []) pending.push([e.to!, false]);
    }
  }
  // Reachability across either direction distinguishes separate paths from multiple entry points.
  const seen = new Set<string>();
  for (const { id, role } of nodes) {
    if (role === "frame" || seen.has(id) || !neighbors.has(id)) continue;
    if (seen.size) issues.push({ code: "disconnected", id });
    const pending = [id];
    while (pending.length) {
      const current = pending.pop()!;
      if (seen.has(current)) continue;
      seen.add(current);
      for (const other of neighbors.get(current) ?? []) pending.push(other);
    }
  }
  const before = new Map([...(previous?.nodes ?? []), ...(previous?.edges ?? [])].map(item => [item.id, item]));
  const added: string[] = [], changed: string[] = [];
  for (const current of [...nodes,...edges]) {
    const prior = before.get(current.id);
    if (!prior) added.push(current.id);
    else if (Object.entries(current).some(([k,v]) => JSON.stringify(v) !== JSON.stringify(Reflect.get(prior,k)))) changed.push(current.id);
    before.delete(current.id);
  }
  return { nodes, edges, starts, ends, issues, added, removed: [...before.keys()], changed };
}

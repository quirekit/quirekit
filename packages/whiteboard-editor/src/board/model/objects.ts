import { whiteboardNoteTapes, whiteboardWindowNote, createWhiteboardElement, whiteboardBindingId, whiteboardRecord } from "@quirekit/whiteboard";
import { v4 as uuid } from "uuid";
import { advances } from "./text/font";
import { anchor, pinned, reanchor, route } from "./bindings/routing";
import { arrowPoints, arrowStyle } from "./arrows";
import { area, center, path, rawBounds, rotate } from "./geometry";
import type { Item, Point, Tool } from "./types";

/** @param item - Any shape. @returns Whether this is a sticky note. */
export function sticky(item: Item): boolean {
  return whiteboardRecord(item.customData) && item.customData.quirekitKind === "note";
}

/** @param items - Resolved live selection. @returns The only applicable grouping command. Label and tape are parts of one note. */
export function groupingAction(items:readonly Item[]):"group"|"ungroup"|undefined {
  const roots=items.filter(e=>!e.containerId);
  if(roots.length<2 || (roots.length===2 && whiteboardNoteTapes(roots).size))return;
  const group=groups(roots[0]!).at(-1);
  return group && roots.every(item=>groups(item).at(-1)===group) ? "ungroup" : "group";
}

/** @param tool - Insertion mode. @param p - Origin. @returns New exchange-compatible element. */
export function createItem(tool: Tool, p: Point): Item {
  const item = createWhiteboardElement(uuid(), tool === "note" ? "rectangle" : tool);
  Object.assign(item, { x: p.x, y: p.y, updated: Date.now(), strokeColor: "#263750", width: 176, height: 112 });
  if (tool === "note")
    Object.assign(item, {
      width: 212,
      height: 150,
      strokeColor: "transparent",
      backgroundColor: "#ffed9b",
      customData: { quirekitKind: "note" }
    });
  if (tool === "rectangle") item.roundness = { type: 3 };
  if (tool === "frame") Object.assign(item, { width: 460, height: 320, name: "", strokeColor: "#94a3b8", strokeWidth: 1 });
  if (tool === "embeddable")
    Object.assign(item, { width: 384, height: 232, strokeColor: "#ccd6e2", backgroundColor: "#ffffff", strokeWidth: 1 });
  if (tool === "text")
    Object.assign(item, {
      width: 20,
      height: 26,
      text: "",
      originalText: "",
      fontSize: 20,
      fontFamily: 2,
      lineHeight: 1.3,
      textAlign: "left",
      verticalAlign: "top",
      containerId: null,
      autoResize: true
    });
  if (tool === "line" || tool === "arrow")
    Object.assign(item, {
      startBinding: null,
      endBinding: null,
      startArrowhead: null,
      endArrowhead: tool === "arrow" ? "arrow" : null,
      elbowed: false,
      points: [
        [0, 0],
        [176, 0]
      ],
      height: 0
    });
  if (tool === "freedraw")
    Object.assign(item, {
      width: 0,
      height: 0,
      strokeWidth: 3,
      points: [[0, 0]],
      pressures: [],
      simulatePressure: true,
      lastCommittedPoint: null
    });
  return item;
}

/** @param label - Text node. @param parent - Optional shape. @returns Reflowed copy preserving the original string. */
export function layoutText(label: Item, parent?: Item): Item {
  const size = Number(label.fontSize ?? 20),
    source = String(label.originalText ?? label.text ?? "");
  const fixed = !parent && label.autoResize === false;
  const edge = parent?.type === "line" || parent?.type === "arrow";
  const ratio = parent?.type === "diamond" ? .5 : parent?.type === "ellipse" ? .7 : 1;
  const limit = !parent ? (fixed ? Math.max(size, label.width) : Infinity)
    : edge ? Math.max(size * 6, Math.min(size * 16, Math.hypot(parent.width, parent.height) - 24))
    : Math.max(size, ratio * parent.width - (ratio < 1 ? 16 : 24));
  const lines: string[] = [];
  let width = size,
    line = "",
    length = 0;
  const measure = advances(label, size);
  for (const char of source) {
    const advance = measure(char);
    if (char === "\n" || (length && length + advance > limit)) {
      // A closing mark belongs with the preceding character, including in CJK decisions.
      const carry = char !== "\n" && /[，。！？、；：）》”]/u.test(char) && Array.from(line).length > 1 ? Array.from(line).at(-1)! : "";
      lines.push(carry ? line.slice(0, -carry.length) : line);
      line = carry;
      length = carry ? size : 0;
      if (char === "\n") continue;
    }
    line += char;
    length += advance;
    width = Math.max(width, length);
  }
  lines.push(line);
  const height = lines.length * size * Number(label.lineHeight ?? 1.25);
  const result = { ...label, width: fixed ? limit : width, height, text: lines.join("\n") };
  if (parent) {
    const p = center(rawBounds(parent));
    const offset = whiteboardWindowNote(parent) ? Math.min(16,parent.height*.12) : 0;
    const dx = edge ? 0 : Math.max(0,(limit-width)/2) * (label.textAlign==="left" ? -1 : label.textAlign==="right" ? 1 : 0);
    const dy = edge ? 0 : Math.max(0,(ratio*parent.height-height-24-2*offset)/2) * (label.verticalAlign==="top" ? -1 : label.verticalAlign==="bottom" ? 1 : 0);
    const aligned = rotate({x:p.x+dx,y:p.y+offset+dy},p,Number(parent.angle??0));
    Object.assign(result, {x:aligned.x-width/2,y:aligned.y-height/2,angle:parent.angle??0});
  }
  return result;
}

/** @param parent - Owning shape. @param text - Initial content. @returns Paired shape and editable text. */
export function withLabel(parent: Item, text: string): [Item, Item] {
  const label = layoutText(
    { ...createItem("text", parent), containerId: parent.id, originalText: text, textAlign: "center", verticalAlign: "middle" },
    parent
  );
  return [parent, label];
}

/** @param item - Object. @param delta - Translation. @param scale - Uniform factor. @param pivot - Group anchor. @returns Transformed copy. */
export function transform(item: Item, delta: Point, scale = 1, pivot: Point = { x: 0, y: 0 }): Item {
  const result: Item = { ...item, x: pivot.x + (item.x - pivot.x) * scale + delta.x, y: pivot.y + (item.y - pivot.y) * scale + delta.y };
  if (scale !== 1) {
    result.width *= scale;
    result.height *= scale;
    if (Array.isArray(item.points)) result.points = path(item).map(p => [(p.x - item.x) * scale, (p.y - item.y) * scale]);
    if (item.type === "text") result.fontSize = Number(item.fontSize ?? 20) * scale;
  }
  return result;
}

/** @param line - Stroke or connector. @param vertices - Absolute points. @returns Normalized local path. */
export function stroke(line: Item, vertices: readonly Point[]): Item {
  const first = vertices[0]!;
  const next = { ...line, x: first.x, y: first.y, points: vertices.map(p => [p.x - first.x, p.y - first.y]) };
  const { width, height } = rawBounds(next);
  return { ...next, width, height };
}

/** @param line - Arrow. @param a - Start target. @param b - End target. @param scene - Obstacles. @returns Border-bound connector. */
export function connect(line: Item, a?: Item, b?: Item, scene?: Iterable<Item>): Item {
  const points = path(line);
  if (points.length < 2) return line;
  const first = points[0]!, last = points.at(-1)!;
  const start = anchor(a,b ?? {...line,...last,width:0,height:0},line.startBinding,first);
  const end = anchor(b,a ?? {...line,...first,width:0,height:0},line.endBinding,last);
  const style = arrowStyle(line);
  const vertices = line.elbowed ? pinned(line) && points.length>2 ? reanchor(points,start.point,end.point) : route(start.point,end.point,a,b,scene)
    : style ? arrowPoints(style,start.point,end.point) : [start.point,...points.slice(1,-1),end.point];
  return {...stroke(line,vertices), startBinding:start.binding, endBinding:end.binding};
}

/** @param item - Scene element. @returns Inner to outer group ids. */
export function groups(item: Item): string[] {
  return Array.isArray(item.groupIds) ? item.groupIds.filter((id): id is string => typeof id === "string") : [];
}

/** @param items - Original objects. @param delta - Offset. @returns Portable copies with fresh identities and local references only. */
export function duplicate(items: readonly Item[], delta: Point): Item[] {
  const ids = new Map(items.map(item => [item.id, uuid()]));
  for (const item of items) for (const group of groups(item)) if (!ids.has(group)) ids.set(group, uuid());
  return items.map(item => {
    const copy: Item = { ...transform(item, delta), id: ids.get(item.id)!, groupIds: groups(item).map(id => ids.get(id)!), boundElements: [] };
    delete copy.index;
    for (const field of ["containerId", "frameId"]) if (item[field]) copy[field] = ids.get(String(item[field])) ?? null;
    for (const field of ["startBinding", "endBinding"]) {
      const ref = item[field],
        target = ids.get(whiteboardBindingId(ref) ?? "");
      if (whiteboardRecord(ref)) copy[field] = target ? { ...ref, elementId: target } : null;
    }
    return copy;
  });
}

/** @param items - Source. @param at - Target center. @returns Centered selection. */
export function centered(items: readonly Item[], at: Point): Item[] {
  const p = center(area(items));
  return duplicate(items, { x: at.x - p.x, y: at.y - p.y });
}

/** @param selected - Group-expanded selection. @returns One editable shape, including the paper of a taped note. */
export function editableTarget(selected: readonly Item[]): Item | undefined {
  const roots = selected.filter(item => !item.containerId);
  const target = roots[0];
  if (!target || !["rectangle", "ellipse", "diamond", "line", "arrow", "text", "embeddable"].includes(target.type)) return;
  if (roots.length === 1) return target;
  const group = groups(target).at(-1);
  if (roots.length === 2 && sticky(target) && group && roots[1]?.type === "rectangle" && groups(roots[1]).at(-1) === group) return target;
}

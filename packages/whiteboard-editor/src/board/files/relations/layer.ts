import { boxOf, center, intersects } from "../../model/geometry";
import type { Box, Item, Scene } from "../../model/types";
import type { Board } from "../../session";
import { node } from "../../ui/dom";
import { fileCard, referenceFor } from "../reference";
import type { WhiteboardFileRelation, WhiteboardFileTone } from "../types";
import { connectionGrip } from "./connect";
import { pathBox } from "./detour";
import type { RelationPath } from "./path";
import { type CardBox, connectedCards, labelBox, labelSize, relationPath, relationRoutes, type RelationRoute } from "./route";

const maximumRelations = 2000;
// Zoomed out, ordinary labels would cover the lines. Relations needing attention stay readable longer.
const ordinaryZoom = 0.6, attentionZoom = 0.35;
// Labels shrink with the cards, down to the smallest size still readable.
const smallestLabel = 0.7;
const colors: Record<WhiteboardFileTone, readonly [string, string]> = {
  neutral: ["#8d99ac", "#8291a8"],
  warning: ["#c27a16", "#dba04b"],
  danger: ["#c4434a", "#e27a80"]
};
const active = "#3975ef";

/** @param ctx - Scene context. @param points - Cubic path. @param color - Line color. @param k - Zoom, for a constant screen width. @param dashed - Whether the connection is not made yet. */
function drawPath(ctx: CanvasRenderingContext2D, points: RelationPath, color: string, k: number, dashed = false): void {
  const [a, b, c, d] = points;
  const angle = Math.atan2(d.y - c.y, d.x - c.x), size = 8 / k;
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 1.75 / k;
  ctx.setLineDash(dashed ? [6 / k, 4 / k] : []);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.bezierCurveTo(b.x, b.y, c.x, c.y, d.x - Math.cos(angle) * size * 0.7, d.y - Math.sin(angle) * size * 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(d.x, d.y);
  for (const turn of [-0.45, 0.45]) ctx.lineTo(d.x - Math.cos(angle + turn) * size, d.y - Math.sin(angle + turn) * size);
  ctx.closePath();
  ctx.fill();
}

/** Host relations drawn over the board. They are never scene objects, so editing and export cannot reach them. */
export class RelationLayer {
  private relations: readonly WhiteboardFileRelation[] | undefined;
  private readonly root: HTMLDivElement;
  private readonly labels = new Map<string, HTMLButtonElement>();
  private readonly grip: ReturnType<typeof connectionGrip>;
  private source: readonly Item[] | undefined;
  private cards = new Map<string, CardBox[]>();
  private routes: RelationRoute[] | undefined;

  /** @param board - Mount owner. */
  constructor(private readonly board: Board) {
    this.root = node(board, "div", "qk-board-relations");
    board.root.append(this.root);
    this.grip = connectionGrip(board, this.root);
  }

  /** @param relations - Current host data, or null to hide lines, labels and the connection grip. */
  set(relations: readonly WhiteboardFileRelation[] | null | undefined): void {
    this.relations = relations?.slice(0, maximumRelations);
    this.routes = undefined;
    this.board.draw();
  }

  /** @param elements - Objects of this frame, replaced on every drag sample. @returns Card extents grouped by file. */
  private locate(elements: readonly Item[]): Map<string, CardBox[]> {
    if (this.source === elements) return this.cards;
    this.source = elements;
    this.cards = new Map();
    this.routes = undefined;
    const namespace = this.board.sources.source?.namespace;
    for (const item of elements) {
      const ref = !item.isDeleted && fileCard(item) ? referenceFor(item) : undefined;
      if (!ref || ref.namespace !== namespace) continue;
      const list = this.cards.get(ref.fileId) ?? [];
      list.push({ id: item.id, box: boxOf(item) });
      this.cards.set(ref.fileId, list);
    }
    return this.cards;
  }

  /** @param item - Selected placement. @returns It and every card it is connected to, or nothing when it stands alone or lines are hidden. */
  connected(item: Item): string[] {
    const ref = fileCard(item) ? referenceFor(item) : undefined;
    if (!ref || !this.relations || ref.namespace !== this.board.sources.source?.namespace) return [];
    const ids = connectedCards(this.locate(this.board.scene.elements), this.relations, ref.fileId);
    return ids.length > 1 ? ids : [];
  }

  /** Forget extents tied to the previous host. */
  reset(): void {
    this.source = undefined;
  }

  /** @param ctx - Scene context after ordinary content. @param scene - Geometry of this frame. @param viewport - Visible extent. */
  paint(ctx: CanvasRenderingContext2D, scene: Scene, viewport: Box): void {
    const { board, relations } = this;
    if (!relations) {
      this.label([], viewport);
      this.grip.place(undefined);
      return;
    }
    const cards = this.locate(scene.elements), { k } = board.camera;
    // Panning and zooming repaint often without moving a card.
    const routes = (this.routes ??= relationRoutes(cards, relations)).filter(route => intersects(pathBox(route.points), viewport));
    const { pending } = this.grip;
    if (routes.length || pending) {
      ctx.save();
      // Cards cover the lines behind them. Clip one card at a time so overlapping cards stay covered.
      for (const { box } of [...cards.values()].flat()) {
        if (!intersects(box, viewport)) continue;
        ctx.beginPath();
        ctx.rect(viewport.x, viewport.y, viewport.width, viewport.height);
        ctx.rect(box.x, box.y, box.width, box.height);
        ctx.clip("evenodd");
      }
      for (const route of routes) {
        const chosen = route.cards.some(id => board.selected.has(id));
        drawPath(ctx, route.points, chosen ? active : colors[route.relation.tone ?? "neutral"][board.dark ? 1 : 0], k);
      }
      if (pending) {
        const from = boxOf(pending.item), to = pending.target ? boxOf(pending.target) : { ...pending.point, width: 0, height: 0 };
        drawPath(ctx, relationPath(from, to), active, k, true);
      }
      ctx.restore();
      if (pending?.target) {
        const box = boxOf(pending.target), pad = 4 / k;
        ctx.save();
        ctx.strokeStyle = active;
        ctx.lineWidth = 2 / k;
        ctx.strokeRect(box.x - pad, box.y - pad, box.width + pad * 2, box.height + pad * 2);
        ctx.restore();
      }
    }
    this.label(routes.filter(({ relation }) => k >= (relation.tone && relation.tone !== "neutral" ? attentionZoom : ordinaryZoom)), viewport);
    this.connectable(scene);
  }

  /** @param scene - Geometry of this frame. Show the grip only beside one editable card. */
  private connectable(scene: Scene): void {
    const { board } = this, { camera } = board;
    const item = board.selected.size === 1 && board.tool === "selection" && !board.readOnly && !board.editing && !board.dragging
      ? board.selection[0] : undefined;
    if (!item || scene !== board.scene || !board.sources.source?.connect || !board.sources.available(item)) return this.grip.place(undefined);
    const box = boxOf(item);
    this.grip.place(item, { x: camera.x + (box.x + box.width) * camera.k, y: camera.y + (box.y + box.height / 2) * camera.k });
  }

  /** @param routes - Labelled connections. @param viewport - Visible extent. Reuse labels by identity so focus and pointer presses survive a repaint. */
  private label(routes: readonly RelationRoute[], viewport: Box): void {
    if (!routes.length && !this.labels.size) return;
    const { board } = this, { x, y, k } = board.camera, scale = Math.max(smallestLabel, Math.min(1, k));
    const unused = new Set(this.labels.keys());
    const cards = [...this.cards.values()].flat().map(card => card.box).filter(box => intersects(box, viewport)), taken: Box[] = [];
    for (const { key, relation, points } of routes) {
      if (!relation.label) continue;
      unused.delete(key);
      let button = this.labels.get(key);
      if (!button) {
        button = node(board, "button", "qk-board-relation");
        button.type = "button";
        button.onpointerdown = event => event.stopPropagation();
        this.root.prepend(button);
        this.labels.set(key, button);
      }
      const { source } = board.sources, open = !!source?.openRelation, target = button;
      button.onclick = () => source?.openRelation?.(relation, target);
      if (button.textContent !== relation.label) button.textContent = relation.label;
      button.disabled = !open;
      button.dataset.tone = relation.tone ?? "neutral";
      const size = labelSize(relation.label), box = labelBox(points, cards, taken, { width: size.width * scale / k, height: size.height * scale / k }), at = center(box);
      taken.push(box);
      const transform = `translate(${x + at.x * k}px,${y + at.y * k}px) translate(-50%,-50%) scale(${scale})`;
      if (button.style.transform !== transform) button.style.transform = transform;
    }
    for (const key of unused) {
      this.labels.get(key)!.remove();
      this.labels.delete(key);
    }
  }
}

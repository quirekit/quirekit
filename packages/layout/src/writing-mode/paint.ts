import {
  createQuireCenterRotationTransform,
  type QuireDisplayCommand,
  type QuireRect
} from "@quirekit/renderer";
import type { QuireTableCellGeometry } from "../table/types";
import type { QuireTextFragment } from "../text/types";
import { resolveQuireWritingModeFrame } from "./frame";
import { resolveQuireUprightCluster } from "./orientation";
import type { QuireVerticalWritingMode } from "./types";

/** Layout node shape whose text can be prepared for upright vertical paint. */
export interface QuireUprightPaintNode {
  /** Text fragments painted by the node itself. */
  readonly textFragments?: readonly QuireTextFragment[] | undefined;
  /** Child nodes painted inside the node. */
  readonly children?: readonly QuireUprightPaintNode[] | undefined;
}

/** Share of the em above the baseline at the center of an ideographic em box. */
export const quireIdeographicCenterRaise = 0.38;

/**
 * Splits the text of logical vertical content so each upright cluster paints
 * as its own fragment, with punctuation replaced by its vertical form.
 *
 * Only `vertical-rl` keeps clusters upright; the sideways modes return the
 * nodes unchanged. Positions come from the fragment caret stops, so the split
 * never measures text again.
 *
 * @param nodes - Logical content nodes of one vertical flow.
 * @param mode - Vertical writing mode of the flow.
 * @returns Nodes ready for paint, sharing unchanged subtrees.
 */
export function prepareQuireUprightPaintNodes<Node extends QuireUprightPaintNode>(
  nodes: readonly Node[],
  mode: QuireVerticalWritingMode
): readonly Node[] {
  return mode === "vertical-rl" ? prepareQuireClusterPaintNodes(nodes, uprightCluster) : nodes;
}

/**
 * Splits the text of content nodes so chosen clusters paint as their own fragments.
 *
 * @param nodes - Content nodes.
 * @param mapCluster - Text a cluster paints alone, or null to keep it in its run.
 * @returns Nodes ready for paint, sharing unchanged subtrees.
 */
export function prepareQuireClusterPaintNodes<Node extends QuireUprightPaintNode>(
  nodes: readonly Node[],
  mapCluster: (cluster: string) => string | null
): readonly Node[] {
  const prepare = (node: Node): Node => {
    const fragments = node.textFragments?.flatMap((fragment) => splitFragment(fragment, mapCluster));
    const children = node.children?.map((child) => prepare(child as Node));
    return {
      ...node,
      ...(fragments === undefined ? {} : { textFragments: fragments }),
      ...(children === undefined ? {} : { children })
    };
  };
  return nodes.map(prepare);
}

/** @param cluster - Grapheme cluster. @returns Its upright paint text, or null when it turns with the line. */
function uprightCluster(cluster: string): string | null {
  const upright = resolveQuireUprightCluster(cluster);
  return upright.upright ? upright.text : null;
}

/**
 * Wraps logical content commands in the transformed clip that turns them into
 * their physical place, standing upright clusters back up.
 *
 * @param id - Stable id prefix of the wrapper.
 * @param physical - Content rectangle in document coordinates.
 * @param mode - Vertical writing mode of the content.
 * @param commands - Commands painted in logical coordinates.
 * @returns One transformed clip command, or nothing for empty content.
 */
export function wrapQuireWritingModeCommands(
  id: string,
  physical: QuireRect,
  mode: QuireVerticalWritingMode,
  commands: readonly QuireDisplayCommand[]
): readonly QuireDisplayCommand[] {
  if (commands.length === 0) return commands;
  const frame = resolveQuireWritingModeFrame(physical, mode);
  const layer = commands[0]?.layer;
  return [{
    id: `${id}:writing-mode`,
    kind: "clip",
    rect: frame.logical,
    transform: frame.toPhysical,
    visualBounds: physical,
    commands: mode === "vertical-rl" ? commands.map(standUpright) : commands,
    ...(layer === undefined ? {} : { layer })
  }];
}

/**
 * Splits one fragment into runs and single clusters.
 *
 * @param fragment - Logical text fragment.
 * @param mapCluster - Text a cluster paints alone, or null to keep it in its run.
 * @returns Pieces covering the same range, or the fragment itself when its
 * caret stops cannot place every cluster.
 */
function splitFragment(fragment: QuireTextFragment, mapCluster: (cluster: string) => string | null): readonly QuireTextFragment[] {
  const { text, range } = fragment;
  if (range.to - range.from !== text.length) return [fragment];
  const stopX = new Map(fragment.caretStops.map((stop) => [stop.position.pos - range.from, stop.localX]));
  const pieces: QuireTextFragment[] = [];
  let runStart = -1;
  let offset = 0;
  const flush = (end: number) => {
    if (runStart >= 0) pieces.push(createPiece(fragment, runStart, end, text.slice(runStart, end), stopX, pieces.length));
    runStart = -1;
  };
  for (const cluster of text) {
    const alone = mapCluster(cluster);
    if (!stopX.has(offset) || !stopX.has(offset + cluster.length)) return [fragment];
    if (alone !== null) {
      flush(offset);
      pieces.push(createPiece(fragment, offset, offset + cluster.length, alone, stopX, pieces.length));
    } else if (runStart < 0) {
      runStart = offset;
    }
    offset += cluster.length;
  }
  flush(offset);
  return pieces.length <= 1 && pieces[0]?.text === text ? [fragment] : pieces;
}

/**
 * Creates one piece of a split fragment.
 *
 * @param fragment - Fragment being split.
 * @param from - Start offset in the fragment text.
 * @param to - End offset in the fragment text.
 * @param text - Text the piece paints.
 * @param stopX - Caret x by text offset.
 * @param index - Piece index within the fragment.
 * @returns Fragment covering `from..to` in its own geometry.
 */
function createPiece(
  fragment: QuireTextFragment,
  from: number,
  to: number,
  text: string,
  stopX: ReadonlyMap<number, number>,
  index: number
): QuireTextFragment {
  const left = stopX.get(from)!;
  const right = stopX.get(to)!;
  const position = fragment.range.from;
  const { shapedRun: _shapedRun, paintOffset, tab: _tab, ...rest } = fragment;
  return {
    ...rest,
    id: `${fragment.id}:upright-${index}`,
    text,
    range: { from: position + from, to: position + to },
    rect: { ...fragment.rect, x: fragment.rect.x + left, width: right - left },
    caretStops: fragment.caretStops
      .filter((stop) => stop.position.pos >= position + from && stop.position.pos <= position + to)
      .map((stop) => ({ ...stop, localX: stop.localX - left })),
    ...(index === 0 && paintOffset !== undefined ? { paintOffset } : {})
  };
}

/**
 * Stands upright clusters back up inside content a writing-mode transform turns.
 *
 * @param commands - Commands painted in logical coordinates of `vertical-rl` content.
 * @returns Commands whose upright clusters paint upright.
 */
export function standQuireUprightCommands(commands: readonly QuireDisplayCommand[]): readonly QuireDisplayCommand[] {
  return commands.map(standUpright);
}

/**
 * Turns one upright cluster command a quarter turn back around its em center.
 *
 * @param command - Logical paint command.
 * @returns Command painting upright inside the turned content.
 */
function standUpright(command: QuireDisplayCommand): QuireDisplayCommand {
  if (command.kind === "clip") return { ...command, commands: command.commands.map(standUpright) };
  if (command.kind !== "text" || [...command.text].length !== 1) return command;
  if (!resolveQuireUprightCluster(command.text).upright) return command;
  const em = Number(/(\d+(?:\.\d+)?)px/.exec(command.font)?.[1] ?? command.rect.height);
  // The em box starts at the pen; spacing after the cluster, such as before Western text, stays outside it.
  const advance = Math.min(command.rect.x + command.rect.width - command.origin.x, em);
  const center = { x: command.origin.x + advance / 2, y: command.origin.y - em * quireIdeographicCenterRaise };
  const box = { x: center.x - em, y: center.y - em, width: em * 2, height: em * 2 };
  return {
    id: `${command.id}:upright`,
    kind: "clip",
    rect: box,
    transform: createQuireCenterRotationTransform(box, -90),
    visualBounds: box,
    commands: [command],
    ...(command.layer === undefined ? {} : { layer: command.layer })
  };
}

/**
 * Paints one table cell's content, turning a vertical cell's logical content
 * into place.
 *
 * @param cells - Cells of the table that owns the content clip.
 * @param clipId - Content clip id, `<cell id>:clip`.
 * @param children - Content nodes of the cell.
 * @param append - Paints nodes; `logical` tells it to skip viewport culling,
 *   since logical rectangles are not where the content appears.
 * @returns Content commands for the clip.
 */
export function paintQuireTableCellContent<Node extends QuireUprightPaintNode>(
  cells: readonly QuireTableCellGeometry[] | undefined,
  clipId: string,
  children: readonly Node[],
  append: (nodes: readonly Node[], logical: boolean) => readonly QuireDisplayCommand[]
): readonly QuireDisplayCommand[] {
  const cell = cells?.find((candidate) => candidate.writingMode !== undefined && candidate.id + ":clip" === clipId);
  if (cell?.writingMode === undefined) return append(children, false);
  const commands = append(prepareQuireUprightPaintNodes(children, cell.writingMode), true);
  return wrapQuireWritingModeCommands(clipId, cell.contentRect, cell.writingMode, commands);
}

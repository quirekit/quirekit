// Group / ungroup shapes (`<p:grpSp>`).
//
// The reference desktop app's "Group" command wraps a selection's shapes in a `<p:grpSp>`
// whose transform maps a child coordinate space onto the slide. At
// creation time the child space is set 1:1 with the group's own slide-space
// bounds (`chOff == off`, `chExt == ext`) — see `group-builder.ts`. That
// convention is what makes `ungroupShapes` a pure structural move in the
// common case (no move/resize since grouping): children already carry
// slide-space coordinates, so no rescale is needed. If the group *was*
// subsequently moved or resized (its `off`/`ext` diverged from its
// `chOff`/`chExt`), ungrouping rescales each child's own transform so it
// keeps its on-slide position and size, including the group rotation and flips.

import {
  readPosition,
  readSize,
  readRotation,
  readFlip,
  setRotation as writeRotation,
  setFlip as writeFlip,
  setPosition as writePosition,
  setSize as writeSize,
} from '../../internal/drawingml/index.ts';
import { buildGroup, classifyShapeElement } from '../../internal/presentationml/index.ts';
import { type XmlElement } from '../../internal/xml/index.ts';
import {
  SHAPE_ELEMENT,
  SHAPE_SLIDE,
  SHAPE_SNAPSHOT,
  SLIDE_SHAPES,
  type SlideShapeData,
} from '../_internal-symbols.ts';
import {
  commitSlideData,
  nextShapeId,
  findShapeSlot,
  isShapeSlot,
  rebuildShapesFromDocument,
  shapeSlotsIn,
  shapesInSlot,
} from './_helpers.ts';
import { replaceGroupContents } from './_group-contents.ts';
import { getGroupTransform } from './shape-read-base.ts';

/**
 * Groups two or more sibling shapes into a single `<p:grpSp>`,
 * returning the new group as a `SlideShapeData`. The group's
 * parent-space bounds are the union of its members' bounds; the members
 * keep their own relative position/size (nothing is rescaled). The
 * target slide is taken from the first shape — every shape must belong
 * to the same slide.
 *
 * Every shape must:
 *   - belong to the same slide as the others,
 *   - share the same immediate parent (the slide or a group),
 *   - have an explicit `<a:xfrm>` (placeholders that inherit position
 *     from the layout have none and can't be grouped),
 *   - appear at most once in `shapes` (grouping the same shape twice
 *     would duplicate its id).
 *
 * The group replaces its members at the position of the earliest one in
 * z-order, preserving member order regardless of selection order. Members
 * become one contiguous block, which can change interleaving with unselected shapes.
 */
export const groupShapes = (
  shapes: ReadonlyArray<SlideShapeData>,
  opts: {
    /** Name for a new group. */
    name?: string;
    /** Replace the children of a sibling group while retaining its identity and frame. */
    replace?: SlideShapeData;
  } = {},
): SlideShapeData => {
  if (shapes.length < 2) {
    throw new Error('groupShapes: at least 2 shapes are required');
  }
  const slide = shapes[0]![SHAPE_SLIDE];
  const spTree = findShapeSlot(shapes[0]!)?.parent;
  if (!spTree) throw new Error('groupShapes: shape is not attached to the slide');
  // A member wrapped in mc:AlternateContent moves into the group with its wrapper.
  const slots = shapeSlotsIn(spTree);

  const seen = new Set<XmlElement>();
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const shape of shapes) {
    if (shape[SHAPE_SLIDE] !== slide) {
      throw new Error('groupShapes: all shapes must belong to the same slide');
    }
    const el = shape[SHAPE_ELEMENT];
    const slot = slots.get(el);
    if (slot === undefined) {
      throw new Error(
        `groupShapes: shape "${shape[SHAPE_SNAPSHOT].name}" is not a direct child of the ` +
          'same parent as the other shapes',
      );
    }
    if (seen.has(slot)) {
      throw new Error(`groupShapes: shape "${shape[SHAPE_SNAPSHOT].name}" was passed twice`);
    }
    seen.add(slot);
    const kind = shape[SHAPE_SNAPSHOT].kind;
    const pos = readPosition(el, kind);
    const size = readSize(el, kind);
    if (pos === null || size === null) {
      throw new Error(
        `groupShapes: shape "${shape[SHAPE_SNAPSHOT].name}" has no explicit position/size ` +
          "(placeholders that inherit geometry from the layout can't be grouped)",
      );
    }
    minX = Math.min(minX, pos.x);
    minY = Math.min(minY, pos.y);
    maxX = Math.max(maxX, pos.x + size.w);
    maxY = Math.max(maxY, pos.y + size.h);
  }

  // Build the group element before touching `spTree.children` — it
  // validates the computed bounds as EMU coordinates and can throw. Doing
  // that after removing the members from the tree would leave the slide
  // missing shapes with no group to replace them.
  // Selection order must not reorder overlapping members.
  const elements = spTree.children.filter(
    (child): child is XmlElement => child.kind === 'element' && seen.has(child),
  );
  const grp = buildGroup({
    id: nextShapeId(slide),
    ...(opts.name !== undefined ? { name: opts.name } : {}),
    x: minX,
    y: minY,
    w: maxX - minX,
    h: maxY - minY,
    children: elements,
  });

  const target = opts.replace?.[SHAPE_ELEMENT];
  if (target && opts.replace) {
    const slot = slots.get(target);
    if (opts.replace[SHAPE_SLIDE] !== slide || opts.replace[SHAPE_SNAPSHOT].kind !== 'group'
        || !slot || seen.has(slot)) {
      throw new Error('groupShapes: expected a separate sibling group');
    }
    replaceGroupContents(slide, target, grp);
  }
  const insertAt = spTree.children.findIndex(
    (child) => child.kind === 'element' && seen.has(child),
  );
  spTree.children = spTree.children.filter((c) => c.kind !== 'element' || !seen.has(c));
  if (!target) spTree.children.splice(insertAt, 0, grp);

  commitSlideData(slide);
  rebuildShapesFromDocument(slide);
  const created = slide[SLIDE_SHAPES].find((s) => s[SHAPE_ELEMENT] === (target ?? grp));
  if (!created) throw new Error('groupShapes: post-condition failed');
  return created;
};

/**
 * Reverses `groupShapes`: removes the `<p:grpSp>` and re-inserts its
 * immediate children into its parent at the group's former position,
 * rescaling each child's own transform so it keeps its on-slide position
 * and size (matters when the group was moved/resized after creation, so
 * its `off`/`ext` diverged from its `chOff`/`chExt`). Returns the
 * children as fresh `SlideShapeData` handles, in their original order.
 * Group rotation and flips are composed with each child transform. Exact
 * preservation of rotated children requires uniform group scaling; anisotropic
 * scaling can introduce shear, which a child shape transform cannot represent.
 *
 * Throws if `group` isn't a group shape, or its `<p:grpSpPr>` carries no
 * `<a:xfrm>` (malformed — every authored group has one).
 */
export const ungroupShapes = (group: SlideShapeData): ReadonlyArray<SlideShapeData> => {
  if (group[SHAPE_SNAPSHOT].kind !== 'group') {
    throw new Error('ungroupShapes: shape is not a group');
  }
  const transform = getGroupTransform(group);
  if (!transform) {
    throw new Error('ungroupShapes: group has no <a:xfrm> on <p:grpSpPr>');
  }
  const { outer, inner } = transform;
  const scaleX = inner.w === 0 ? 1 : outer.w / inner.w;
  const scaleY = inner.h === 0 ? 1 : outer.h / inner.h;

  const rotation = readRotation(group[SHAPE_ELEMENT], 'group');
  const flip = readFlip(group[SHAPE_ELEMENT], 'group')!;
  const angle = (rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const centerX = outer.x + outer.w / 2;
  const centerY = outer.y + outer.h / 2;

  const slide = group[SHAPE_SLIDE];
  const found = findShapeSlot(group);
  if (!found) throw new Error('ungroupShapes: group is not attached to the slide');
  const spTree = found.parent;
  const idx = spTree.children.indexOf(found.slot);
  const groupEl = group[SHAPE_ELEMENT];

  // Each slot moves out whole; every shape it holds (all branches of an
  // mc:AlternateContent) gets the same transform.
  const slots = groupEl.children.filter(isShapeSlot);
  const moved = slots.flatMap(shapesInSlot);
  for (const element of moved) {
    const child = { element, kind: classifyShapeElement(element)! };
    const pos = readPosition(child.element, child.kind);
    const size = readSize(child.element, child.kind);
    if (pos !== null && size !== null) {
      const width = size.w * scaleX;
      const height = size.h * scaleY;
      const dx =
        (outer.x + (pos.x + size.w / 2 - inner.x) * scaleX - centerX) * (flip.horizontal ? -1 : 1);
      const dy =
        (outer.y + (pos.y + size.h / 2 - inner.y) * scaleY - centerY) * (flip.vertical ? -1 : 1);
      writePosition(
        child.element,
        child.kind,
        Math.round(centerX + dx * cos - dy * sin - width / 2),
        Math.round(centerY + dx * sin + dy * cos - height / 2),
      );
      writeSize(child.element, child.kind, Math.round(width), Math.round(height));
      if (rotation !== 0 || flip.horizontal || flip.vertical) {
        // A reflection reverses the child's rotation before the parent turn.
        const childRotation = readRotation(child.element, child.kind);
        const childFlip = readFlip(child.element, child.kind)!;
        writeRotation(
          child.element,
          child.kind,
          rotation + (flip.horizontal !== flip.vertical ? -childRotation : childRotation),
        );
        writeFlip(child.element, child.kind, {
          horizontal: flip.horizontal !== childFlip.horizontal,
          vertical: flip.vertical !== childFlip.vertical,
        });
      }
    }
  }

  spTree.children.splice(idx, 1, ...slots);

  commitSlideData(slide);
  rebuildShapesFromDocument(slide);
  // Document order, so the children come back in their original order.
  const movedSet = new Set(moved);
  return slide[SLIDE_SHAPES].filter((s) => movedSet.has(s[SHAPE_ELEMENT]));
};

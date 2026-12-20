import type { PartName } from '../../internal/opc/index.ts';
import type { OpcPackage } from '../../internal/parts/index.ts';
import {
  INTERNAL_PACKAGE, SLIDE_DOCUMENT, SLIDE_PART, SLIDE_PART_NAME, SLIDE_SHAPES, SHAPE_ELEMENT,
  SHAPE_SNAPSHOT, type PresentationData, type SlideData, type SlideShapeData,
} from '../_internal-symbols.ts';
import { emu } from '../units.ts';
import { rebuildShapesFromDocument } from '../fn/_helpers.ts';
import { readPartDoc, requirePartSpTree } from '../fn/_part-placeholders.ts';
import { addSlideImage, addSlideShape, addSlideTextBox } from '../fn/shape-authoring.ts';
import { getShapeBounds, getShapeId, getShapeKind, getShapeName, getShapeText, renameShape, setShapeBounds } from '../fn/shape-read-base.ts';
import { getShapeFillColor } from '../fn/shape-read-paint.ts';
import { setShapeFill, setShapeNoFill, setShapeNoStroke } from '../fn/shape-fill-stroke.ts';
import { getShapeRunFormat } from '../fn/shape-color.ts';
import { getShapeParagraphCount, getShapeRunCount } from '../fn/shape-runs.ts';
import { setShapeAlignment, setShapeText, setShapeTextAnchor, setShapeTextFormat } from '../fn/shape-text.ts';
import { removeShape } from '../fn/shape-removal-zorder.ts';
import { requireMaster } from '../fn/slide-masters.ts';
import { validateTypography } from './styles.ts';
import type { MasterBounds, MasterDecorationEdit, MasterDecorationPatch } from './types.ts';

/** @param pkg - Source or staged package. @param name - Checked master part. @returns A drawing owner scoped to its own part and relationships. */
function drawing(pkg: OpcPackage, name: PartName) {
  const { doc } = readPartDoc(pkg, name);
  const tree = requirePartSpTree(doc.root);
  const owner: SlideData = {
    [INTERNAL_PACKAGE]: pkg, [SLIDE_DOCUMENT]: doc, [SLIDE_PART_NAME]: name,
    [SLIDE_PART]: { root: doc.root, shapes: [] }, [SLIDE_SHAPES]: [],
  };
  rebuildShapesFromDocument(owner);
  const direct = new Set(tree.children);
  const decorations = owner[SLIDE_SHAPES].filter(shape => {
    const item = shape[SHAPE_SNAPSHOT];
    return direct.has(shape[SHAPE_ELEMENT]) && item.placeholderType === null && item.placeholderIdx === null &&
      (item.kind === 'shape' || item.kind === 'picture' || item.kind === 'connector');
  });
  return { owner, decorations };
}

/** @param shape - Master shape. @returns Explicit first-run properties, without resolving the theme. */
function labelStyle(shape: SlideShapeData) {
  if (getShapeKind(shape) !== 'shape' || !getShapeParagraphCount(shape) || !getShapeRunCount(shape, 0)) return {};
  const format = getShapeRunFormat(shape, 0, 0);
  if (!format) return {};
  const { size, color, font, bold } = format;
  return { ...(size && { size }), ...(typeof color === 'string' && color.startsWith('#') && { color }),
    ...(font && { font }), ...(bold !== undefined && { bold }) };
}

/** @param fill - RGB background. @returns Black or white, whichever contrasts more with the solid fill. */
function ink(fill: string): string {
  const rgb = [1, 3, 5].map(offset => {
    const channel = Number.parseInt(fill.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]! > 0.179 ? '#000000' : '#FFFFFF';
}

/** @param deck - Document. @param master - Master part. @returns Top-level decorations, addressed by their own drawing ids. */
export function getMasterDecorations(deck: PresentationData, master: string) {
  const { decorations } = drawing(deck[INTERNAL_PACKAGE], requireMaster(deck, master));
  return decorations.map(shape => ({
    id: getShapeId(shape), kind: getShapeKind(shape), name: getShapeName(shape), bounds: getShapeBounds(shape),
    text: getShapeText(shape), ...labelStyle(shape), fill: getShapeKind(shape) === 'shape' ? getShapeFillColor(shape) : null,
  }));
}

/** @param box - Proposed bounds. @returns Validated geometry. */
function bounds(box: MasterBounds) {
  if (![box.x, box.y, box.w, box.h].every(v => Number.isFinite(v) && Math.abs(v) < 2147483648) || box.w < 1 || box.h < 1)
    throw new RangeError('Choose finite master bounds with positive size.');
  return { x: emu(box.x), y: emu(box.y), w: emu(box.w), h: emu(box.h) };
}

/** @param shape - New or existing decoration. @param patch - Explicit edits. */
function paint(shape: SlideShapeData, patch: MasterDecorationPatch): void {
  const { text, fill, font, size, color, bold } = patch;
  validateTypography(patch);
  if (patch.name !== undefined) renameShape(shape, patch.name);
  if (getShapeKind(shape) !== 'shape' && [text, fill, font, size, color, bold].some(v => v !== undefined))
    throw new Error('Only shape decorations support text and fill.');
  if (text !== undefined && getShapeText(shape) !== text) setShapeText(shape, text, { preserveFormatting: true });
  if (fill === null) setShapeNoFill(shape);
  else if (fill !== undefined) {
    if (!/^#[\da-f]{6}$/iu.test(fill)) throw new RangeError('Expected an RGB fill.');
    setShapeFill(shape, fill as `#${string}`);
  }
  if (font || size || color || bold !== undefined)
    setShapeTextFormat(shape, { ...(font && { font, fontEastAsian: font }), ...(size && { size }), ...(color && { color: color as `#${string}` }), ...(bold !== undefined && { bold }) });
}

/**
 * @param deck - Document.
 * @param master - Master part.
 * @param edit - One operation, validated against that master's shape tree.
 * @returns The id used for subsequent edits.
 */
export function editMasterDecoration(deck: PresentationData, master: string, edit: MasterDecorationEdit): number {
  const name = requireMaster(deck, master);
  return deck[INTERNAL_PACKAGE].stage(pkg => {
    const { owner, decorations } = drawing(pkg, name);
    if (edit.op === 'image') return getShapeId(addSlideImage(owner, edit.bytes, {
      ...bounds(edit.bounds), ...(edit.name && { name: edit.name }),
    }));
    if (edit.op === 'add') {
      const box = bounds(edit.bounds);
      const shape = edit.kind === 'text' ? addSlideTextBox(owner, { ...box, text: edit.text ?? '' })
        : addSlideShape(owner, { ...box, preset: edit.kind });
      setShapeNoStroke(shape);
      if (edit.text && edit.fill) {
        paint(shape, { size: 12, color: ink(edit.fill), ...edit });
        setShapeTextAnchor(shape, 'center');
        setShapeAlignment(shape, 'center');
      } else paint(shape, edit);
      return getShapeId(shape);
    }
    const matches = decorations.filter(shape => getShapeId(shape) === edit.id);
    if (matches.length !== 1) throw new Error('Choose a single master decoration, not a placeholder.');
    const shape = matches[0]!;
    if (edit.op === 'remove') removeShape(shape);
    else {
      if (edit.bounds) setShapeBounds(shape, bounds(edit.bounds));
      paint(shape, edit);
    }
    return edit.id;
  });
}

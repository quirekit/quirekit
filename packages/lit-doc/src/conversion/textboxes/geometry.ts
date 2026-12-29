import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import type { FreeformCommand, FreeformPath } from '../../word/drawings/freeform/types'
import { joinFreeformSubpaths } from '../../word/drawings/freeform/join'
import type { ProjectionContext } from '../xml/types'
import type { DrawingXmlFactory } from '../drawings/types'

/**
 * Writes a shape's geometry: a preset, or a custom path for a legacy freeform.
 * @param element - Drawing XML factory.
 * @param geometry - Preset name or `custom`.
 * @param path - Freeform path when the geometry is custom.
 * @param adjustments - Adjust values of the preset in guide order.
 * @param context - Output owner receiving approximation diagnostics.
 * @returns `a:prstGeom` or `a:custGeom`.
 */
export function shapeGeometry(element: DrawingXmlFactory, geometry: string, path: FreeformPath | undefined,
  adjustments: readonly number[] | undefined, context: ProjectionContext): DocxXmlElementPlan {
  if (geometry !== 'custom' || !path) return element('a', 'prstGeom', { prst: geometry }, [element('a', 'avLst', {},
    adjustments?.map((value, index) => element('a', 'gd', { name: adjustments.length === 1 ? 'adj' : `adj${index + 1}`, fmla: `val ${value}` })) ?? [])])
  /** @param point - Path coordinate. @returns `a:pt`. */
  const pt = (point: readonly [number, number]) => element('a', 'pt', { x: point[0], y: point[1] })
  /** @param command - Source command. @returns Path command element. */
  const command = (command: FreeformCommand): DocxXmlElementPlan => command.kind === 'close' ? element('a', 'close')
    : command.kind === 'curve' ? element('a', 'cubicBezTo', {}, command.points.map(pt))
      : element('a', command.kind === 'move' ? 'moveTo' : 'lnTo', {}, [pt(command.point)])
  const joined = joinFreeformSubpaths(path.subpaths)
  if (joined.cut) context.diagnose({ code: 'freeform-fill-split', kind: 'approximation', source: 'textbox',
    message: 'A freeform longer than one DrawingML path is split at subpath boundaries; contours on different sides of a split fill separately.' })
  return element('a', 'custGeom', {}, [element('a', 'avLst'), element('a', 'gdLst'), element('a', 'ahLst'), element('a', 'cxnLst'),
    element('a', 'rect', { l: 'l', t: 't', r: 'r', b: 'b' }),
    element('a', 'pathLst', {}, joined.paths.map(subpath => element('a', 'path', { w: path.width, h: path.height,
      ...(subpath.fill ? {} : { fill: 'none' }), ...(subpath.stroke ? {} : { stroke: '0' }) }, subpath.commands.map(command))))])
}

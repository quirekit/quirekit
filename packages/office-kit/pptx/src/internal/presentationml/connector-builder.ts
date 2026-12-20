// Builds a straight-line connector shape (`<p:cxnSp>` with
// `<a:prstGeom prst="line">`).
//
// PPTX represents a connector as a shape whose bounding box has its
// upper-left corner at `(min(x1,x2), min(y1,y2))` and extent of
// `(|x2-x1|, |y2-y1|)`. Direction (which end is "from" and which is
// "to") is captured via `flipH` / `flipV` on the xfrm.

import type { Color } from '../drawingml/index.ts';
import { emuCoordinate, emuExtent, lineWidthEmu } from '../bounds.ts';
import { type XmlElement, NS, attr, elem, qname } from '../xml/index.ts';
import { buildColorElement } from '../drawingml/color.ts';

const NAME_CXN_SP = qname('p', 'cxnSp', NS.pml);
const NAME_NV_CXN_SP_PR = qname('p', 'nvCxnSpPr', NS.pml);
const NAME_C_NV_PR = qname('p', 'cNvPr', NS.pml);
const NAME_C_NV_CXN_SP_PR = qname('p', 'cNvCxnSpPr', NS.pml);
const NAME_NV_PR = qname('p', 'nvPr', NS.pml);
const NAME_SP_PR = qname('p', 'spPr', NS.pml);
const NAME_A_XFRM = qname('a', 'xfrm', NS.dml);
const NAME_OFF = qname('a', 'off', NS.dml);
const NAME_EXT = qname('a', 'ext', NS.dml);
const NAME_PRST_GEOM = qname('a', 'prstGeom', NS.dml);
const NAME_AV_LST = qname('a', 'avLst', NS.dml);
const NAME_LN = qname('a', 'ln', NS.dml);
const NAME_SOLID_FILL = qname('a', 'solidFill', NS.dml);
const NAME_STYLE = qname('p', 'style', NS.pml);
const NAME_LN_REF = qname('a', 'lnRef', NS.dml);
const NAME_FILL_REF = qname('a', 'fillRef', NS.dml);
const NAME_EFFECT_REF = qname('a', 'effectRef', NS.dml);
const NAME_FONT_REF = qname('a', 'fontRef', NS.dml);
const NAME_SCHEME_CLR = qname('a', 'schemeClr', NS.dml);
const ATTR_IDX = qname('', 'idx', '');
const ATTR_VAL = qname('', 'val', '');
const ATTR_ID = qname('', 'id', '');
const ATTR_NAME = qname('', 'name', '');
const ATTR_X = qname('', 'x', '');
const ATTR_Y = qname('', 'y', '');
const ATTR_CX = qname('', 'cx', '');
const ATTR_CY = qname('', 'cy', '');
const ATTR_PRST = qname('', 'prst', '');
const ATTR_W = qname('', 'w', '');
const ATTR_FLIP_H = qname('', 'flipH', '');
const ATTR_FLIP_V = qname('', 'flipV', '');

export interface ConnectorOptions {
  id: number;
  name?: string;
  /** Start point in EMU. */
  from: { x: number; y: number; connection?: { id: number; site: number } };
  /** End point in EMU. */
  to: { x: number; y: number; connection?: { id: number; site: number } };
  /**
   * Line color. Same accepted forms as `setFill` — `#RRGGBB`, scheme
   * tokens, etc. When omitted the reference desktop app applies the layout's default
   * line color.
   */
  color?: Color;
  /** Line width in EMU. The reference desktop app's hairline default is `9525` (0.75pt). */
  widthEmu?: number;
}

/** Returns a `<p:cxnSp>` straight-line connector. */
export const buildConnector = (opts: ConnectorOptions): XmlElement => {
  const name = opts.name ?? `Straight Connector ${opts.id}`;

  const cNvPr = elem(NAME_C_NV_PR, {
    attrs: [attr(ATTR_ID, String(opts.id)), attr(ATTR_NAME, name)],
  });
  const connections = [];
  for (const [tag, point] of [['stCxn', opts.from], ['endCxn', opts.to]] as const) {
    if (!point.connection) continue;
    const { id, site } = point.connection;
    connections.push(elem(qname('a', tag, NS.dml), {
      attrs: [attr(ATTR_ID, String(id)), attr(ATTR_IDX, String(site))],
    }));
  }
  const cNvCxnSpPr = elem(NAME_C_NV_CXN_SP_PR, { children: connections });
  const nvCxnSpPr = elem(NAME_NV_CXN_SP_PR, {
    children: [cNvPr, cNvCxnSpPr, elem(NAME_NV_PR)],
  });

  const x = Math.min(opts.from.x, opts.to.x);
  const y = Math.min(opts.from.y, opts.to.y);
  const cx = Math.abs(opts.to.x - opts.from.x);
  const cy = Math.abs(opts.to.y - opts.from.y);
  const flipH = opts.from.x > opts.to.x;
  const flipV = opts.from.y > opts.to.y;

  const xfrmAttrs = [];
  if (flipH) xfrmAttrs.push(attr(ATTR_FLIP_H, '1'));
  if (flipV) xfrmAttrs.push(attr(ATTR_FLIP_V, '1'));
  const xfrm = elem(NAME_A_XFRM, {
    attrs: xfrmAttrs,
    children: [
      // Round to whole EMU; fractional ST_Coordinate values corrupt the file.
      elem(NAME_OFF, {
        attrs: [
          attr(ATTR_X, String(emuCoordinate(x, 'addSlideLine: x'))),
          attr(ATTR_Y, String(emuCoordinate(y, 'addSlideLine: y'))),
        ],
      }),
      elem(NAME_EXT, {
        attrs: [
          attr(ATTR_CX, String(emuExtent(cx, 'addSlideLine: width'))),
          attr(ATTR_CY, String(emuExtent(cy, 'addSlideLine: height'))),
        ],
      }),
    ],
  });
  const prstGeom = elem(NAME_PRST_GEOM, {
    attrs: [attr(ATTR_PRST, 'line')],
    children: [elem(NAME_AV_LST)],
  });

  const hasExplicitLine = opts.color !== undefined || opts.widthEmu !== undefined;
  const spPrChildren: XmlElement[] = [xfrm, prstGeom];
  if (hasExplicitLine) {
    const ln = elem(NAME_LN, {
      attrs:
        opts.widthEmu !== undefined
          ? [attr(ATTR_W, String(lineWidthEmu(opts.widthEmu, 'addSlideLine: widthEmu')))]
          : [],
      children:
        opts.color !== undefined
          ? [elem(NAME_SOLID_FILL, { children: [buildColorElement(opts.color)] })]
          : [],
    });
    spPrChildren.push(ln);
  }
  const spPr = elem(NAME_SP_PR, { children: spPrChildren });

  const children: XmlElement[] = [nvCxnSpPr, spPr];
  // A connector is a stroke-only open path. With no explicit <a:ln> AND no
  // <p:style>, the reference desktop app has no outline to draw and the line is invisible.
  // Emit the reference desktop app's default connector style (lnRef idx="1" → the theme's
  // first line style in accent1) so an unstyled line still renders.
  if (!hasExplicitLine) {
    const styleRef = (name: typeof NAME_LN_REF, idx: string, clr: string): XmlElement =>
      elem(name, {
        attrs: [attr(ATTR_IDX, idx)],
        children: [elem(NAME_SCHEME_CLR, { attrs: [attr(ATTR_VAL, clr)] })],
      });
    children.push(
      elem(NAME_STYLE, {
        children: [
          styleRef(NAME_LN_REF, '1', 'accent1'),
          styleRef(NAME_FILL_REF, '0', 'accent1'),
          styleRef(NAME_EFFECT_REF, '0', 'accent1'),
          styleRef(NAME_FONT_REF, 'minor', 'tx1'),
        ],
      }),
    );
  }

  return elem(NAME_CXN_SP, { children });
};

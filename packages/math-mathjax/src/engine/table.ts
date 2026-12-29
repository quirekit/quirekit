import type { MmlNode } from '@mathjax/src/js/core/MmlTree/MmlNode.js';
import type { LiteDocument } from '@mathjax/src/js/adaptors/lite/Document.js';
import type { LiteElement } from '@mathjax/src/js/adaptors/lite/Element.js';
import type { LiteText } from '@mathjax/src/js/adaptors/lite/Text.js';
import type { SVG } from '@mathjax/src/js/output/svg.js';
import type { SvgWrapper } from '@mathjax/src/js/output/svg/Wrapper.js';
import type { SvgMtableNTD } from '@mathjax/src/js/output/svg/Wrappers/mtable.js';

/** Wrapper factory of the isolated output. */
type Factory = SVG<LiteElement, LiteText, LiteDocument>['factory'];
/** Table wrapper of the isolated output. */
type TableWrapper = SvgMtableNTD<LiteElement, LiteText, LiteDocument>;
/** Constructor of a table wrapper. */
type TableClass = new (factory: Factory, node: MmlNode, parent?: SvgWrapper<LiteElement, LiteText, LiteDocument>) => TableWrapper;

/** Smallest distance between the content of two rows that are spaced by their baselines, in em. */
const rowClearance = 1 / 3;

/**
 * Adds Word's table spacing, which MathML cannot express: `data-row-pitch` is the distance between the baselines of two rows and
 * grows only where their content would touch, and `data-column-width` is the smallest width of a column. Both are in em.
 * The table class is extended through its factory: MathJax's wrapper modules import each other in a circle, so importing one of
 * them directly fails in bundled output.
 * @param factory - Factory of one output.
 */
export function addWordTableSpacing(factory: Factory): void {
  const Table = factory.getNodeClass('mtable') as unknown as TableClass;
  /** Table whose rows and columns are spaced like Word's. */
  class SpacedTable extends Table {
    /**
     * Reads one spacing attribute.
     * @param name - Attribute name.
     * @returns Length in em, or undefined when it is not written.
     */
    private length(name: string): number | undefined {
      const value = Number.parseFloat(String(this.node.attributes.getExplicit(name)));
      return Number.isFinite(value) ? value : undefined;
    }

    /**
     * Measures cells without the minimum row height MathJax adds for its own row spacing.
     * @returns Row and column extents.
     */
    override getTableData(): ReturnType<TableWrapper['getTableData']> {
      if (this.length('data-row-pitch') !== undefined) this.node.setProperty('useHeight', false);
      const measured = !this.data;
      const data = super.getTableData();
      const width = this.length('data-column-width') ?? 0;
      if (measured) data.W.forEach((own, index) => { data.W[index] = Math.max(own, width); });
      return data;
    }

    /** Converts the distance between baselines to the gaps between the measured rows. */
    private spaceRows(): void {
      const pitch = this.length('data-row-pitch');
      if (pitch === undefined) return;
      const { H, D } = this.getTableData();
      this.rSpace = this.rSpace.map((_space, index) => Math.max(rowClearance, pitch - D[index]! - H[index + 1]!));
    }

    /** @inheritdoc */
    override computeBBox(...parameters: Parameters<TableWrapper['computeBBox']>): void {
      this.spaceRows();
      super.computeBBox(...parameters);
    }

    /** @inheritdoc */
    override getRowHalfSpacing(): number[] {
      this.spaceRows();
      return super.getRowHalfSpacing();
    }
  }

  factory.setNodeClass('mtable', SpacedTable as unknown as ReturnType<Factory['getNodeClass']>);
}

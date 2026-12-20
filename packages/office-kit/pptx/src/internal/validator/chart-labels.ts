import { isStackedBarPlot } from '../chartml/label-position.ts';
import { NS, firstChildElement, getAttrValue, parseXml, qname, qnameEquals, walkElements } from '../xml/index.ts';

const bars = [qname('c', 'barChart', NS.chart), qname('c', 'bar3DChart', NS.chart)];
const grouping = qname('c', 'grouping', NS.chart);
const position = qname('c', 'dLblPos', NS.chart);
const value = qname('', 'val', '');
const decoder = new TextDecoder();

/**
 * Inspect the actual XML so unsupported series and individual point overrides are checked too.
 * @param bytes - Chart part referenced by a slide.
 * @returns The first compatibility error in this part, if any.
 */
export function chartLabelProblem(bytes: Uint8Array): string | undefined {
  let problem: string | undefined;
  try {
    walkElements(parseXml(decoder.decode(bytes)).root, plot => {
      if (problem) return false;
      if (!bars.some(name => qnameEquals(plot.name, name))) return true;
      const mode = firstChildElement(plot, grouping);
      // A sibling line plot in a combination chart owns a different set of labels.
      if (mode && isStackedBarPlot('bar', getAttrValue(mode, value))) {
        walkElements(plot, node => {
          if (qnameEquals(node.name, position) && getAttrValue(node, value) === 'outEnd') {
            problem = 'Stacked bar or column labels use outEnd. Choose inEnd, ctr or inBase.';
          }
          return !problem;
        });
      }
      return false;
    });
  } catch {
    return 'Chart XML could not be parsed.';
  }
  return problem;
}

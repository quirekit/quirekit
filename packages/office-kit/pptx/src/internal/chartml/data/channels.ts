import { NS, type XmlElement, allChildElements, attr, elem, firstChildElement, qname, text as textNode } from '../../xml/index.ts';

const NAME_C_F = qname('c', 'f', NS.chart);
const NAME_C_STR_REF = qname('c', 'strRef', NS.chart);
const NAME_C_STR_LIT = qname('c', 'strLit', NS.chart);
const NAME_C_STR_CACHE = qname('c', 'strCache', NS.chart);
const NAME_C_NUM_REF = qname('c', 'numRef', NS.chart);
const NAME_C_NUM_LIT = qname('c', 'numLit', NS.chart);
const NAME_C_NUM_CACHE = qname('c', 'numCache', NS.chart);
const NAME_C_MULTI_LVL_STR_REF = qname('c', 'multiLvlStrRef', NS.chart);
const NAME_C_MULTI_LVL_STR_CACHE = qname('c', 'multiLvlStrCache', NS.chart);
const NAME_C_LVL = qname('c', 'lvl', NS.chart);
const NAME_C_FORMAT_CODE = qname('c', 'formatCode', NS.chart);
const NAME_C_PT_COUNT = qname('c', 'ptCount', NS.chart);
const NAME_C_EXT_LST = qname('c', 'extLst', NS.chart);
const ATTR_VAL = qname('', 'val', '');
const ATTR_IDX = qname('', 'idx', '');

/** A `c:` element named like `sibling`, so it uses the prefix the part already declares.
 * @param sibling - Namespace owner. @param localName - Element name. @param init - Content. @returns Chart element. */
export const chartElem = (
  sibling: XmlElement,
  localName: string,
  init: Parameters<typeof elem>[1] = {},
): XmlElement => elem(qname(sibling.name.prefix, localName, NS.chart), init);

/** @param ref - Data reference. @param formula - Workbook address. */
const setFormula = (ref: XmlElement, formula: string): void => {
  const f = firstChildElement(ref, NAME_C_F);
  if (f) f.children = [textNode(formula)];
  else ref.children.unshift(chartElem(ref, 'f', { children: [textNode(formula)] }));
};

// Rewrites the points of a CT_StrData / CT_NumData, keeping its
// `formatCode` and `extLst`: they are what a number format or an
// extension written by another app lives in.
/** @param cache - Existing channel cache. @param points - New values including gaps. */
const setCachePoints = (cache: XmlElement, points: ReadonlyArray<string | null>): void => {
  const formatCode = allChildElements(cache, NAME_C_FORMAT_CODE);
  const extLst = allChildElements(cache, NAME_C_EXT_LST);
  const ptCount = firstChildElement(cache, NAME_C_PT_COUNT) ?? chartElem(cache, 'ptCount');
  ptCount.attrs = [attr(ATTR_VAL, String(points.length))];
  cache.children = [...formatCode, ptCount, ...pointElems(cache, points), ...extLst];
};

/** @param sibling - Namespace owner. @param points - New values. @returns Nonempty points with their original indices. */
const pointElems = (sibling: XmlElement, points: ReadonlyArray<string | null>): XmlElement[] =>
  points.flatMap((point, i) =>
    point === null
      ? []
      : [
          chartElem(sibling, 'pt', {
            attrs: [attr(ATTR_IDX, String(i))],
            children: [chartElem(sibling, 'v', { children: [textNode(point)] })],
          }),
        ],
  );

/**
 * Rewrites a `c:cat` / `c:val` / `c:tx` channel: its formula when `formula`
 * is given, its cached points when `points` is.
 * @param channel - Existing channel. @param formula - New range, if embedded. @param points - Replacement cache values.
 */
export const setChannel = (
  channel: XmlElement,
  formula: string | null,
  points: ReadonlyArray<string | null> | null,
): void => {
  for (const [refName, cacheName] of [
    [NAME_C_STR_REF, NAME_C_STR_CACHE],
    [NAME_C_NUM_REF, NAME_C_NUM_CACHE],
  ] as const) {
    const ref = firstChildElement(channel, refName);
    if (!ref) continue;
    if (formula !== null) setFormula(ref, formula);
    if (points !== null) {
      let cache = firstChildElement(ref, cacheName);
      if (!cache) {
        cache = chartElem(ref, cacheName.localName);
        ref.children.push(cache);
      }
      setCachePoints(cache, points);
    }
    return;
  }
  const literal =
    firstChildElement(channel, NAME_C_STR_LIT) ?? firstChildElement(channel, NAME_C_NUM_LIT);
  if (literal && points !== null) setCachePoints(literal, points);
  const multiLevel = firstChildElement(channel, NAME_C_MULTI_LVL_STR_REF);
  if (!multiLevel) return;
  if (formula !== null) setFormula(multiLevel, formula);
  if (points !== null) setSingleLevelCache(multiLevel, points);
};

// pptxgenjs writes plain text categories as a one-level `c:multiLvlStrRef`;
// several levels never reach here (setChartData refuses them).
/** @param ref - A single-level label reference. @param points - Labels. */
const setSingleLevelCache = (ref: XmlElement, points: ReadonlyArray<string | null>): void => {
  const cache =
    firstChildElement(ref, NAME_C_MULTI_LVL_STR_CACHE) ?? chartElem(ref, 'multiLvlStrCache');
  if (!ref.children.includes(cache)) ref.children.push(cache);
  const lvl = firstChildElement(cache, NAME_C_LVL) ?? chartElem(cache, 'lvl');
  const ptCount = firstChildElement(cache, NAME_C_PT_COUNT) ?? chartElem(cache, 'ptCount');
  ptCount.attrs = [attr(ATTR_VAL, String(points.length))];
  lvl.children = [...pointElems(cache, points), ...allChildElements(lvl, NAME_C_EXT_LST)];
  cache.children = [ptCount, lvl, ...allChildElements(cache, NAME_C_EXT_LST)];
};

/** @param channel - Category source. @returns Whether the cells are numbers. */
export const isNumericChannel = (channel: XmlElement): boolean =>
  firstChildElement(channel, NAME_C_NUM_REF) !== null ||
  firstChildElement(channel, NAME_C_NUM_LIT) !== null;

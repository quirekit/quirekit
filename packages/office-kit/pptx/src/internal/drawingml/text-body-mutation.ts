// Mutating helpers for `a:txBody`. Companion to `text-body.ts`, which is
// read-only.
//
// Why a separate file: the read-only path is hot (called on every slide
// load), the mutation path runs only when the user calls a `set*` method.
// Keeping them separate keeps `text-body.ts` small and clearly side-effect-
// free.

import { diagramBranches } from '../diagram/compatibility/branches.ts';
import { buildEquation, type EquationSpec } from './math.ts';
import { oneOf } from '../bounds.ts';
import { AUTO_NUMBER_SCHEMES } from '../enum-values.ts';

import {
  NS,
  type XmlAttr,
  type XmlElement,
  type XmlNode,
  type XmlText,
  attr,
  elem,
  firstChildElement,
  qname,
  text,
  walkElements,
} from '../xml/index.ts';
import { type ImageEmbedder, type TextFormat, applyRunFormat } from './text-format.ts';

const NAME_BU_CHAR = qname('a', 'buChar', NS.dml);
const NAME_BU_AUTO_NUM = qname('a', 'buAutoNum', NS.dml);
const NAME_BU_NONE = qname('a', 'buNone', NS.dml);
const NAME_BU_FONT = qname('a', 'buFont', NS.dml);
const ATTR_CHAR = qname('', 'char', '');
const ATTR_BU_TYPE = qname('', 'type', '');
const ATTR_TYPEFACE = qname('', 'typeface', '');

const NAME_P = qname('a', 'p', NS.dml);
const NAME_R = qname('a', 'r', NS.dml);
const NAME_T = qname('a', 't', NS.dml);
const NAME_RPR = qname('a', 'rPr', NS.dml);
const NAME_PPR = qname('a', 'pPr', NS.dml);
const NAME_END_PARA_RPR = qname('a', 'endParaRPr', NS.dml);
const NAME_BR = qname('a', 'br', NS.dml);
const RUN_LINE_BREAK = /\r?\n/;
const ATTR_XML_SPACE = qname('xml', 'space', NS.xml);

const cloneAttrs = (attrs: ReadonlyArray<XmlAttr>): XmlAttr[] =>
  attrs.map((a) => attr(a.name, a.value));

const cloneElement = (e: XmlElement): XmlElement =>
  elem(e.name, {
    attrs: cloneAttrs(e.attrs),
    prefixDecls: new Map(e.prefixDecls),
    children: e.children.map(cloneNode),
  });

const cloneNode = (n: XmlNode): XmlNode => {
  switch (n.kind) {
    case 'element':
      return cloneElement(n);
    case 'text':
      return { kind: 'text', data: n.data };
    case 'cdata':
      return { kind: 'cdata', data: n.data };
    case 'comment':
      return { kind: 'comment', data: n.data };
    case 'pi':
      return { kind: 'pi', target: n.target, data: n.data };
  }
};

/**
 * Returns the first `a:rPr` reachable on the first run of the first paragraph
 * inside `txBody`. Used to preserve formatting on text replacement: we clone
 * the original rPr into the new run so font, color, size, etc. survive.
 */
const findFirstRunProperties = (txBody: XmlElement): XmlElement | null => {
  const firstP = firstChildElement(txBody, NAME_P);
  if (firstP === null) return null;
  const firstR = firstChildElement(firstP, NAME_R);
  if (firstR === null) return null;
  return firstChildElement(firstR, NAME_RPR);
};

/**
 * Returns the first `a:pPr` from the first paragraph. Used to preserve
 * paragraph-level formatting (alignment, bullet, indent) when replacing.
 */
const findFirstParagraphProperties = (txBody: XmlElement): XmlElement | null => {
  const firstP = firstChildElement(txBody, NAME_P);
  if (firstP === null) return null;
  return firstChildElement(firstP, NAME_PPR);
};

const removeAllParagraphs = (txBody: XmlElement): void => {
  txBody.children = txBody.children.filter(
    (c) => !(c.kind === 'element' && c.name.namespaceURI === NS.dml && c.name.localName === 'p'),
  );
};

// Token pattern: `{{key}}` where `key` matches any non-brace characters.
// This is the same syntax docxtemplater / Handlebars use, and it survives
// XML escaping cleanly since `{` and `}` are not XML metacharacters.
export const TOKEN_PATTERN = /\{\{([^{}]+)\}\}/g;

/**
 * Replaces `{{key}}` tokens in every `a:t` element under `root` with values
 * from `tokens`. Tokens whose key is not in `tokens` are left untouched.
 *
 * Returns the number of substitutions performed. Useful for callers that
 * want to know whether anything matched.
 *
 * Limitation: a token must fit entirely within one `<a:t>` element to
 * match. The reference desktop app normally serializes contiguous user text as a single
 * `<a:t>`, so the limitation only bites when a placeholder was edited
 * character-by-character (causing the reference desktop app to split runs). For those
 * cases, fall back to `setText()`.
 */
export const replaceTokensInTree = (root: XmlElement, tokens: Record<string, string>): number => {
  let count = 0;
  walkElements(root, (el) => {
    if (diagramBranches(el)) return false;
    if (el.name.namespaceURI !== NAME_T.namespaceURI) return;
    if (el.name.localName !== 't') return;
    const child = el.children[0];
    if (!child || child.kind !== 'text') return;
    const before = child.data;
    let didMatch = false;
    const after = before.replace(TOKEN_PATTERN, (match, key: string) => {
      if (Object.hasOwn(tokens, key)) {
        didMatch = true;
        return tokens[key] ?? '';
      }
      return match;
    });
    if (didMatch) {
      child.data = after;
      count++;
    }
    return undefined;
  });
  return count;
};

/** @param from - Literal text or user expression. @returns A private, global search expression. */
export function replacementPattern(from: string | RegExp): RegExp {
  return (
    typeof from === 'string'
      ? new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')
      : new RegExp(from.source, from.global ? from.flags : `${from.flags}g`));
}

/**
 * @param source - Original paragraph or label.
 * @param match - Match within that text.
 * @param replacement - JavaScript replacement string.
 * @returns The literal value after expanding captures and replacement tokens.
 */
export const replacementText = (source: string, match: RegExpExecArray, replacement: string): string =>
  replacement.replace(/\$(\$|&|`|'|[0-9]{1,2}|<[^>]*>)/g, (token: string, key: string) => {
    if (key === '$') return '$';
    if (key === '&') return match[0];
    if (key === '`') return source.slice(0, match.index);
    if (key === "'") return source.slice(match.index + match[0].length);
    if (key.startsWith('<')) {
      return match.groups === undefined ? token : (match.groups[key.slice(1, -1)] ?? '');
    }
    const index = Number(key);
    if (index > 0 && index < match.length) return match[index] ?? '';
    const first = Number(key[0]);
    if (key.length === 2 && first > 0 && first < match.length) {
      return (match[first] ?? '') + key[1];
    }
    return token;
  });

const replaceTextAcrossRuns = (nodes: XmlText[], pattern: RegExp, replacement: string): number => {
  if (nodes.length === 0) return 0;
  const source = nodes.map((node) => node.data).join('');
  const output = nodes.map(() => '');
  let nodeIndex = 0;
  let nodeOffset = 0;
  let position = 0;
  const consume = (end: number, keep: boolean): void => {
    while (position < end) {
      const node = nodes[nodeIndex]!;
      const length = Math.min(end - position, node.data.length - nodeOffset);
      if (keep) output[nodeIndex] += node.data.slice(nodeOffset, nodeOffset + length);
      position += length;
      nodeOffset += length;
      if (nodeOffset === node.data.length && nodeIndex < nodes.length - 1) {
        nodeIndex++;
        nodeOffset = 0;
      }
    }
  };
  // Every paragraph starts a fresh search using our private expression.
  pattern.lastIndex = 0;
  for (const match of source.matchAll(pattern)) {
    const value = replacementText(source, match, replacement);
    if (value === match[0]) continue;
    consume(match.index, true);
    // At a run boundary, replacement inherits the following run's format.
    while (nodeOffset === nodes[nodeIndex]!.data.length && nodeIndex < nodes.length - 1) {
      nodeIndex++;
      nodeOffset = 0;
    }
    output[nodeIndex] += value;
    consume(match.index + match[0].length, false);
  }
  consume(source.length, true);
  let count = 0;
  nodes.forEach((node, index) => {
    if (node.data !== output[index]) {
      node.data = output[index]!;
      count++;
    }
  });
  return count;
};

/**
 * Replace text across adjacent runs, keeping unmatched text in its original
 * runs and giving inserted text the first matched run's formatting. Paragraphs
 * and explicit line breaks bound matches. Returns the number of changed a:t
 * elements, preserving the public mutation-count contract.
 */
export const replaceTextInTree = (root: XmlElement, from: string | RegExp, to: string): number => {
  const pattern = replacementPattern(from);
  let count = 0;
  walkElements(root, (el) => {
    if (diagramBranches(el)) return false;
    if (el.name.namespaceURI !== NS.dml) return;
    if (el.name.localName === 'p') {
      let nodes: XmlText[] = [];
      for (const child of el.children) {
        if (child.kind !== 'element') continue;
        if (child.name.namespaceURI === NS.dml && child.name.localName === 'br') {
          count += replaceTextAcrossRuns(nodes, pattern, to);
          nodes = [];
        } else {
          walkElements(child, (runChild) => {
            if (runChild.name.namespaceURI !== NS.dml || runChild.name.localName !== 't') return;
            const value = runChild.children[0];
            if (value?.kind === 'text') nodes.push(value);
          });
        }
      }
      count += replaceTextAcrossRuns(nodes, pattern, to);
      return false;
    }
    if (el.name.localName === 't') {
      const child = el.children[0];
      if (child?.kind === 'text') count += replaceTextAcrossRuns([child], pattern, to);
    }
    return undefined;
  });
  return count;
};

/**
 * Bullet style descriptor for a paragraph.
 *
 *   - `'bullet'` — shortcut for `{ char: '•' }`.
 *   - `'number'` — shortcut for `{ autoNum: 'arabicPeriod' }` (1., 2., 3.).
 *   - `'none'` — emits `<a:buNone/>`, forcing the paragraph to be bullet-free
 *     even if the layout has a bullet default.
 *   - `{ char }` — custom bullet character (any single grapheme).
 *   - `{ autoNum }` — any ECMA-376 `ST_TextAutonumberScheme` token
 *     (`arabicPeriod`, `romanLcParenR`, `alphaUcPeriod`, ...).
 */
export type BulletStyle = 'bullet' | 'number' | 'none' | { char: string } | { autoNum: string; startAt?: number };

const normalizeBulletStyle = (
  s: BulletStyle,
  caller: string,
): { kind: 'char'; char: string } | { kind: 'autoNum'; type: string; startAt?: number } | { kind: 'none' } => {
  if (typeof s === 'string') oneOf(s, ['bullet', 'number', 'none'], `${caller}: bullets`);
  if (s === 'bullet') return { kind: 'char', char: '•' };
  if (s === 'number') return { kind: 'autoNum', type: 'arabicPeriod' };
  if (s === 'none') return { kind: 'none' };
  if ('char' in s) return { kind: 'char', char: s.char };
  if (s.startAt !== undefined && (!Number.isInteger(s.startAt) || s.startAt < 1 || s.startAt > 32767)) {
    throw new RangeError(caller + ': bullets.startAt must be an integer from 1 to 32767');
  }
  return {
    kind: 'autoNum',
    ...(s.startAt === undefined ? {} : { startAt: s.startAt }),
    type: oneOf(s.autoNum, AUTO_NUMBER_SCHEMES, `${caller}: bullets.autoNum`),
  };
};

/** Check a list before editing a text range or creating its text body.
 * @param style - Requested list marker.
 */
export function validateBulletStyle(style: BulletStyle): void {
  normalizeBulletStyle(style, 'setShapeText');
}

type NormalizedBullet = ReturnType<typeof normalizeBulletStyle>;

const buildBulletElement = (n: NormalizedBullet): XmlElement => {
  switch (n.kind) {
    case 'char':
      return elem(NAME_BU_CHAR, { attrs: [attr(ATTR_CHAR, n.char)] });
    case 'autoNum':
      // Each paragraph in a list shares the same base, including after a split.
      return elem(NAME_BU_AUTO_NUM, { attrs: [
        attr(ATTR_BU_TYPE, n.type),
        ...(n.startAt === undefined ? [] : [attr(qname('', 'startAt', ''), String(n.startAt))]),
      ] });
    case 'none':
      return elem(NAME_BU_NONE);
  }
};

const NAME_PPR_FOR_BULLET = qname('a', 'pPr', NS.dml);
const NAME_P_FOR_BULLET = qname('a', 'p', NS.dml);

/**
 * Paragraph horizontal alignment per `ST_TextAlignType` (ECMA-376
 * §17.18.59). The library accepts plain-English names and translates to
 * the spec tokens; advanced callers can pass the raw token directly.
 */
export type ParagraphAlignment =
  | 'left'
  | 'center'
  | 'right'
  | 'justify'
  | 'distribute'
  | ParagraphAlignmentToken;

const ALIGNMENT_TOKENS = ['l', 'ctr', 'r', 'just', 'dist', 'justLow', 'thaiDist'] as const;

/**
 * The `ST_TextAlignType` tokens themselves — what a literal `algn` read
 * returns. Setters take the wider `ParagraphAlignment`; reads never produce a
 * plain-English name, because `justLow` and `thaiDist` have none and a read
 * must not lose them.
 */
export type ParagraphAlignmentToken = (typeof ALIGNMENT_TOKENS)[number];

/**
 * Parses an `algn` attribute value from a file. A value outside
 * `ST_TextAlignType` is malformed input and reads as unset.
 */
export const parseAlignmentToken = (value: string | null): ParagraphAlignmentToken | null =>
  ALIGNMENT_TOKENS.find((token) => token === value) ?? null;

export const alignToken = (a: ParagraphAlignment, caller: string): string => {
  oneOf(
    a,
    [
      'left',
      'center',
      'right',
      'justify',
      'distribute',
      'l',
      'ctr',
      'r',
      'just',
      'dist',
      'justLow',
      'thaiDist',
    ],
    `${caller}: align`,
  );
  switch (a) {
    case 'left':
    case 'l':
      return 'l';
    case 'center':
    case 'ctr':
      return 'ctr';
    case 'right':
    case 'r':
      return 'r';
    case 'justify':
    case 'just':
      return 'just';
    case 'distribute':
    case 'dist':
      return 'dist';
    default:
      return a;
  }
};

const ATTR_ALGN = qname('', 'algn', '');

/**
 * Sets `<a:pPr algn="...">` on every paragraph in `txBody`. Existing
 * pPr attributes other than `algn` are preserved.
 */
export const applyAlignmentToAllParagraphs = (
  txBody: XmlElement,
  align: ParagraphAlignment,
  caller = 'setShapeAlignment',
): void => {
  applyAlignmentTokenToAllParagraphs(txBody, alignToken(align, caller));
};

export const applyAlignmentTokenToAllParagraphs = (txBody: XmlElement, token: string): void => {
  for (const p of txBody.children) {
    if (
      p.kind !== 'element' ||
      p.name.namespaceURI !== NAME_P_FOR_BULLET.namespaceURI ||
      p.name.localName !== 'p'
    ) {
      continue;
    }
    let pPr = firstChildElement(p, NAME_PPR_FOR_BULLET);
    if (pPr === null) {
      pPr = elem(NAME_PPR_FOR_BULLET);
      p.children.unshift(pPr);
    }
    pPr.attrs = pPr.attrs.filter((a) => a.name.localName !== 'algn');
    pPr.attrs.push(attr(ATTR_ALGN, token));
  }
};

/**
 * Sets the bullet style on a single `<a:p>` paragraph. Drops any
 * existing bullet child element (`a:buChar`, `a:buAutoNum`, `a:buNone`)
 * before inserting the new one. Creates `<a:pPr>` if absent.
 */
// The reference desktop app's default hanging indent for a bulleted paragraph, by list level
// (0-based). These mirror the master `bodyStyle` lvlNpPr defaults, so a bullet
// authored on a *text box* — which inherits the `otherStyle` (marL=0), not the
// body style — still gets the standard bullet/text gap instead of the glyph
// jammed against the text. PptxGenJS and the reference desktop app both write these explicitly.
const BULLET_INDENT_BY_LEVEL: ReadonlyArray<{ marL: number; indent: number }> = [
  { marL: 342900, indent: -342900 },
  { marL: 742950, indent: -285750 },
  { marL: 1143000, indent: -228600 },
  { marL: 1600200, indent: -228600 },
  { marL: 2057400, indent: -228600 },
];
// The indents above suit 18 pt text, the text-box default (a 27 pt hanging
// indent, 1.5 times the size, at the top level), and scale with the text: at
// 14 pt the stock 0.375 in left the bullet far from its text.
const BULLET_INDENT_BASE_PT = 18;
const HUNDREDTHS_PER_PT = 100;

// A paragraph's text size: its first run's, else its end-of-paragraph size,
// else the text-box default the stock indents suit.
const paragraphSizePt = (paragraph: XmlElement): number => {
  for (const child of paragraph.children) {
    if (child.kind !== 'element' || child.name.namespaceURI !== NS.dml) continue;
    const props =
      child.name.localName === 'r' || child.name.localName === 'fld'
        ? firstChildElement(child, NAME_RPR)
        : child.name.localName === 'endParaRPr'
          ? child
          : null;
    const sz = props?.attrs.find((a) => a.name.namespaceURI === '' && a.name.localName === 'sz');
    if (sz !== undefined) return Number(sz.value) / HUNDREDTHS_PER_PT;
  }
  return BULLET_INDENT_BASE_PT;
};

const bulletIndentForLevel = (lvl: number, sizePt: number): { marL: number; indent: number } => {
  const base = BULLET_INDENT_BY_LEVEL[Math.min(lvl, BULLET_INDENT_BY_LEVEL.length - 1)]!;
  const scale = sizePt / BULLET_INDENT_BASE_PT;
  return { marL: Math.round(base.marL * scale), indent: Math.round(base.indent * scale) };
};

const ATTR_MAR_L = qname('', 'marL', '');
const ATTR_INDENT = qname('', 'indent', '');

export const updateBulletIndentForLevel = (
  paragraph: XmlElement,
  pPr: XmlElement,
  previousLevel: number,
  level: number,
): void => {
  const sizePt = paragraphSizePt(paragraph);
  const previous = bulletIndentForLevel(previousLevel, sizePt);
  const marL = pPr.attrs.find((a) => a.name.namespaceURI === '' && a.name.localName === 'marL');
  const indent = pPr.attrs.find((a) => a.name.namespaceURI === '' && a.name.localName === 'indent');
  if (marL?.value !== String(previous.marL) || indent?.value !== String(previous.indent)) return;
  const next = bulletIndentForLevel(level, sizePt);
  pPr.attrs = pPr.attrs.map((a) =>
    a === marL
      ? attr(a.name, String(next.marL))
      : a === indent
        ? attr(a.name, String(next.indent))
        : a,
  );
};

const hasAttr = (el: XmlElement, local: string): boolean =>
  el.attrs.some((a) => a.name.namespaceURI === '' && a.name.localName === local);

const applyNormalizedBullet = (paragraph: XmlElement, style: NormalizedBullet): void => {
  let pPr = firstChildElement(paragraph, NAME_PPR_FOR_BULLET);
  if (pPr === null) {
    pPr = elem(NAME_PPR_FOR_BULLET);
    // <a:pPr> must be the first child of <a:p>.
    paragraph.children.unshift(pPr);
  }
  // Remove any existing bullet child (and the number font we may have added).
  pPr.children = pPr.children.filter(
    (c) =>
      !(
        c.kind === 'element' &&
        c.name.namespaceURI === NS.dml &&
        (c.name.localName === 'buChar' ||
          c.name.localName === 'buAutoNum' ||
          c.name.localName === 'buNone' ||
          c.name.localName === 'buFontTx' || c.name.localName === 'buBlip' || c.name.localName === 'buFont')
      ),
  );

  // A visible bullet needs a hanging indent or the glyph overlaps the text.
  // Only fill it in when the caller hasn't set their own marL / indent, and
  // never for `none` (which removes the bullet). marL / indent are pPr
  // ATTRIBUTES, so they must come before the bullet child element.
  if (style.kind !== 'none') {
    const lvl = Number.parseInt(
      pPr.attrs.find((a) => a.name.localName === 'lvl')?.value ?? '0',
      10,
    );
    const { marL, indent } = bulletIndentForLevel(
      Number.isFinite(lvl) ? lvl : 0,
      paragraphSizePt(paragraph),
    );
    if (!hasAttr(pPr, 'marL')) pPr.attrs.push(attr(ATTR_MAR_L, String(marL)));
    if (!hasAttr(pPr, 'indent')) pPr.attrs.push(attr(ATTR_INDENT, String(indent)));
  }

  // A numbered list needs a bullet font so the number glyph has a face —
  // the reference desktop app and PptxGenJS emit `<a:buFont typeface="+mj-lt"/>` (the theme's
  // major font) ahead of `<a:buAutoNum>`. A character bullet carries its glyph
  // directly and needs none. `<a:buFont>` precedes the bullet child per the
  // CT_TextParagraphProperties element order.
  const markers = [buildBulletElement(style)];
  if (style.kind === 'autoNum') {
    markers.unshift(elem(NAME_BU_FONT, { attrs: [attr(ATTR_TYPEFACE, '+mj-lt')] }));
  }
  const tail = pPr.children.findIndex(c => c.kind === 'element' && c.name.namespaceURI === NS.dml &&
    ['tabLst', 'defRPr', 'extLst'].includes(c.name.localName));
  pPr.children.splice(tail < 0 ? pPr.children.length : tail, 0, ...markers);
};

export const applyBulletToParagraph = (paragraph: XmlElement, style: BulletStyle): void => {
  applyNormalizedBullet(paragraph, normalizeBulletStyle(style, 'setParagraphBullet'));
};

export const applyBulletToAllParagraphs = (txBody: XmlElement, style: BulletStyle): void => {
  const normalized = normalizeBulletStyle(style, 'setShapeBulletStyle');
  for (const p of txBody.children) {
    if (
      p.kind !== 'element' ||
      p.name.namespaceURI !== NAME_P_FOR_BULLET.namespaceURI ||
      p.name.localName !== 'p'
    ) {
      continue;
    }
    applyNormalizedBullet(p, normalized);
  }
};

/**
 * Replaces the entire visible text of a `txBody` element with `value`.
 * Newlines in `value` start a new paragraph.
 *
 * The first existing `a:rPr` (run properties) and `a:pPr` (paragraph
 * properties) are cloned into every new paragraph so that font, color, size,
 * alignment, and bullet style survive the replacement. If the source had
 * mixed formatting per run, that gets collapsed into the first-run formatting
 * across the entire new text — matching what the reference desktop app does when you select
 * all and type.
 *
 * The `bodyPr` and `lstStyle` children (if any) are preserved untouched.
 */
export const setTextBody = (
  txBody: XmlElement,
  value: string,
  bullets?: BulletStyle,
  newlines: 'paragraph' | 'break' = 'paragraph',
): void => {
  const normalized =
    bullets === undefined ? undefined : normalizeBulletStyle(bullets, 'setShapeText');
  const rPrTemplate = findFirstRunProperties(txBody);
  const pPrTemplate = findFirstParagraphProperties(txBody);

  removeAllParagraphs(txBody);

  const lines = newlines === 'break' ? [value] : value.split('\n');
  for (const line of lines) {
    // Per the strict ECMA schema, `<a:t>` does NOT accept `xml:space`. We
    // split on `\n` so each `<a:t>` holds a single line and leading /
    // trailing whitespace is handled by the body / lst style, not by an
    // illegal attribute on the text element.
    const runs = line.split('\n').flatMap((part, index) => [
      ...(index
        ? [
            elem(qname('a', 'br', NS.dml), {
              children: rPrTemplate ? [cloneElement(rPrTemplate)] : [],
            }),
          ]
        : []),
      ...(part || !line
        ? [
            elem(NAME_R, {
              children: [
                ...(rPrTemplate ? [cloneElement(rPrTemplate)] : []),
                elem(NAME_T, { children: part ? [text(part)] : [] }),
              ],
            }),
          ]
        : []),
    ]);
    const p = elem(NAME_P, {
      children: [...(pPrTemplate ? [cloneElement(pPrTemplate)] : []), ...runs],
    });
    if (normalized !== undefined) applyNormalizedBullet(p, normalized);
    txBody.children.push(p);
  }
  void ATTR_XML_SPACE;
};

/** One run of a `ParagraphSpec`: text plus the format applied to its `<a:rPr>`. */
export interface RunSpec {
  /**
   * Run text. Unlike `setShapeText`, a newline (`\n` or `\r\n`) does not
   * start a paragraph: it is written as a line break (`<a:br>`) between runs of
   * the same format, since a raw newline inside `<a:t>` reads as a paragraph
   * break in some apps and as a line break in others.
   */
  readonly text: string;
  readonly format?: TextFormat;
}

/** One paragraph for `setTextBodyParagraphs`: optional alignment plus its runs. */
export interface ParagraphSpec {
  readonly align?: ParagraphAlignment;
  /** Text runs and equations, in reading order. */
  readonly runs: ReadonlyArray<RunSpec | EquationSpec>;
  /**
   * Format of the paragraph-end mark (`<a:endParaRPr>`), the place to give a
   * paragraph with no runs a font size. Omit to write no `<a:endParaRPr>`.
   */
  readonly endFormat?: TextFormat;
}

/**
 * Builds the `<a:p>` elements for `paragraphs`. Every format is validated
 * here, so a caller that builds before it touches the tree leaves the
 * existing text intact when a value is rejected.
 */
export const buildTextBodyParagraphs = (
  paragraphs: ReadonlyArray<ParagraphSpec>,
  caller = 'setShapeParagraphs',
  images?: ImageEmbedder,
): ReadonlyArray<XmlElement> => {
  // CT_TextBody requires at least one <a:p>; `[{ runs: [] }]` is the empty body.
  if (paragraphs.length === 0) {
    throw new Error('setTextBodyParagraphs: at least one paragraph is required');
  }
  const build = (embedder: ImageEmbedder | undefined): XmlElement[] => {
    const built: XmlElement[] = [];
    // for...of, not map: map skips the holes of a sparse array and would hand
    // them on as undefined children.
    for (const para of paragraphs) {
      const children: XmlElement[] = [];
      if (para.align !== undefined) {
        children.push(elem(NAME_PPR, { attrs: [attr(ATTR_ALGN, alignToken(para.align, caller))] }));
      }
      for (const run of para.runs) {
        if ('equation' in run) {
          children.push(buildEquation(run, caller, embedder));
          continue;
        }
        const rPr = elem(NAME_RPR);
        if (run.format !== undefined) applyRunFormat(rPr, run.format, caller, embedder);
        const lines = run.text.split(RUN_LINE_BREAK);
        lines.forEach((line, index) => {
          if (index > 0) children.push(elem(NAME_BR, { children: [cloneElement(rPr)] }));
          // An empty piece around a break would only add an empty run.
          if (line.length > 0 || lines.length === 1) {
            const t = elem(NAME_T, { children: line.length > 0 ? [text(line)] : [] });
            children.push(elem(NAME_R, { children: [cloneElement(rPr), t] }));
          }
        });
      }
      // CT_TextParagraph is a sequence: <a:endParaRPr> comes after every run.
      if (para.endFormat !== undefined) {
        const endParaRPr = elem(NAME_END_PARA_RPR);
        applyRunFormat(endParaRPr, para.endFormat, caller, embedder);
        children.push(endParaRPr);
      }
      built.push(elem(NAME_P, { children }));
    }
    return built;
  };
  // A later rejected format must not leave an earlier run's picture embedded.
  if (images) build({ check: images.check, embed: () => '' });
  return build(images);
};

export const replaceTextBodyParagraphs = (
  txBody: XmlElement,
  built: ReadonlyArray<XmlElement>,
): void => {
  removeAllParagraphs(txBody);
  txBody.children.push(...built);
};

/**
 * Replaces every paragraph of `txBody` with explicitly structured ones.
 * Unlike `setTextBody`, nothing is inherited from the existing runs: each
 * run gets a fresh `<a:rPr>` carrying only its own `format`. A rejected
 * format throws before `txBody` changes.
 */
export const setTextBodyParagraphs = (
  txBody: XmlElement,
  paragraphs: ReadonlyArray<ParagraphSpec>,
  images?: ImageEmbedder,
): void => {
  replaceTextBodyParagraphs(txBody, buildTextBodyParagraphs(paragraphs, undefined, images));
};

import type { Node } from "@quirekit/pm";
import type { QuireAiDocumentSettingCapability, QuireAiDocumentSettingPart } from "@quirekit/ai-contract";
import type { QuireDocumentChange } from "../../document-sdk/types";
import type { QuireAiChangeBlock } from "./types";
import { describeQuireAiSettingEdit, quireAiSettingsTitle } from "./settings";

/** Body block found in both documents. */
export interface QuireAiBlockPair {
  /** Source block. */
  readonly before: QuireAiChangeBlock;
  /** Candidate block. */
  readonly after: QuireAiChangeBlock;
}

/** @param block - Compared block. @returns Whether it shows nothing. */
const isEmpty = (block: QuireAiChangeBlock) => block.chars.length === 0 && block.objects.length === 0;

/**
 * Compares the settings of numbered document parts, such as sections, by the content they hold.
 *
 * Inserting a part renumbers those after it, so numbers cannot pair them. A part whose content came
 * from a source part pairs with it; a part left with no content on either side is new or removed.
 *
 * @param setting - Setting group with per-part values.
 * @param source - Document before the edit.
 * @param candidate - Document after the edit.
 * @param pairs - Body blocks found on both sides, in document order.
 * @returns Part changes, or null when the parts did not move and labels already pair them.
 */
export function describeQuireAiPartChanges(setting: QuireAiDocumentSettingCapability, source: Node, candidate: Node, pairs: readonly QuireAiBlockPair[]): QuireDocumentChange[] | null {
  if (setting.parts === undefined) return null;
  let before: readonly QuireAiDocumentSettingPart[];
  let after: readonly QuireAiDocumentSettingPart[];
  try {
    before = setting.parts(source);
    after = setting.parts(candidate);
    const labels = [source, candidate].map(doc => setting.read(doc).map(entry => entry.label).join("\u0000"));
    if (before.length === after.length && labels[0] === labels[1]) return null;
  } catch {
    return null;
  }

  // Empty paragraphs look alike, so blocks with content decide first where a part came from.
  const origins = after.map(part => {
    const held = pairs.filter(pair => holds(part, pair.after));
    const pair = held.find(item => !isEmpty(item.after)) ?? held[0];
    const origin = pair === undefined ? -1 : before.findIndex(item => holds(item, pair.before));
    return { origin, certain: pair !== undefined && !isEmpty(pair.after) };
  });
  const heirs = new Map<number, number>();
  for (const certain of [true, false]) {
    origins.forEach((item, index) => {
      if (item.origin >= 0 && item.certain === certain && !heirs.has(item.origin)) heirs.set(item.origin, index);
    });
  }
  // Rewritten parts share no block: pair what is left in order, between the same neighbours.
  const paired = new Map([...heirs].map(([origin, index]) => [index, origin]));
  before.forEach((_, origin) => {
    if (heirs.has(origin) || pairs.some(pair => holds(before[origin]!, pair.before) && !isEmpty(pair.before))) return;
    const previous = origin === 0 ? -1 : heirs.get(origin - 1);
    if (previous === undefined || previous + 1 >= after.length || paired.has(previous + 1) || origins[previous + 1]!.certain) return;
    heirs.set(origin, previous + 1);
    paired.set(previous + 1, origin);
  });

  const changes: QuireDocumentChange[] = [];
  let sourcePoint = 0;
  after.forEach((part, index) => {
    const origin = paired.get(index);
    if (origin !== undefined) {
      const old = before[origin]!;
      sourcePoint = old.to;
      if (old.value !== part.value) changes.push(describeQuireAiSettingEdit(part.title, old.value, part.value));
      return;
    }
    // The rest of a part that a new one was placed into is not a second new part.
    const from = origins[index]!;
    if (from.certain && index > 0 && paired.get(index - 1) === undefined && before[from.origin]!.value === part.value) return;
    changes.push({
      kind: "inserted", section: quireAiSettingsTitle, excerpt: `${part.title}：${part.value}`, formats: [],
      source: { from: sourcePoint, to: sourcePoint }, candidate: { from: part.from, to: part.to }
    });
  });
  before.forEach((part, origin) => {
    if (!heirs.has(origin)) changes.push({ kind: "removed", section: quireAiSettingsTitle, excerpt: `${part.title}：${part.value}`, formats: [] });
  });
  return changes;
}

/**
 * Counts the empty paragraphs that came with a new part as part of it.
 *
 * Which of several equal empty paragraphs is the new one is arbitrary, so an added part also takes
 * the empty paragraph reported beside it. So does one placed right before or after the part, such as the
 * paragraph Word needs between a table and a section break.
 *
 * @param parts - Part changes.
 * @param blocks - Block changes in document order.
 * @param after - Candidate blocks.
 * @returns All changes with the empty paragraphs folded into their part.
 */
export function foldQuireAiEmptyBlocks(parts: readonly QuireDocumentChange[], blocks: readonly QuireDocumentChange[], after: readonly QuireAiChangeBlock[]): QuireDocumentChange[] {
  const rest = [...blocks];
  const folded = parts.map(part => {
    if (part.kind !== "inserted" || part.candidate === undefined) return part;
    const range = part.candidate;
    let count = after.filter(block => block.section === undefined && isEmpty(block) && holds(range, block)).length;
    let emptyBlocks = 0;
    for (; count > 0; count -= 1) {
      const candidates = rest.filter(isEmptyInsertion);
      const next = candidates.find(change => change.candidate !== undefined && change.candidate.from >= range.from && change.candidate.to <= range.to) ?? candidates[0];
      if (next === undefined) break;
      rest.splice(rest.indexOf(next), 1);
      emptyBlocks += 1;
    }
    for (const beside of [adjacent(range.from, -1), adjacent(range.to, 1)]) {
      const index = rest.findIndex(change => isEmptyInsertion(change) && beside(change.candidate!));
      if (index < 0) continue;
      rest.splice(index, 1);
      emptyBlocks += 1;
    }
    return emptyBlocks === 0 ? part : { ...part, emptyBlocks };
  });
  return [...folded, ...rest];
}

/** @param part - Range of a part. @param block - Block of the same document. @returns Whether the part holds the block. */
function holds(part: { readonly from: number; readonly to: number }, block: QuireAiChangeBlock): boolean {
  return block.range.from >= part.from && block.range.to <= part.to;
}

/** @param change - Reported change. @returns Whether it adds an empty body paragraph. */
function isEmptyInsertion(change: QuireDocumentChange): boolean {
  return change.kind === "inserted" && change.section === undefined && change.excerpt === "" && !change.objects?.length && change.candidate !== undefined;
}

/**
 * @param edge - Start or end of a part.
 * @param side - Before the start or after the end.
 * @returns Test for a block whose content is separated from that edge only by the two nodes' own boundaries.
 */
function adjacent(edge: number, side: -1 | 1): (block: { readonly from: number; readonly to: number }) => boolean {
  return block => side < 0 ? edge - block.to === 2 : block.from - edge === 2;
}

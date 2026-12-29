import { childrenOf, tagOf } from "../decode/nodes";
import { decodeOmml } from "../update";
import { withChildren } from "../xml/build";
import type { OmmlElement } from "../types";
import { isProperties, type RevisionAttributes } from "./layers";
import { normalizeOmmlRevisions } from "./normalize";
import { keptUnit, settleOmml, type RevisedUnit } from "./settle";
import type { FormulaChange, FormulaRevision, FormulaRevisionDecision, FormulaRevisionKind } from "./types";

/** Revision tags as they appear in serialized OMML. */
const revisionTags = /"w:(?:ins|del|moveFrom|moveTo|rPrChange)":/u;

/**
 * Reports whether serialized OMML holds revisions; most formulas do not and need no parsing.
 * @param json - Preserve-order OMML as JSON.
 * @returns Whether it holds any.
 */
export function mentionsOmmlRevision(json: string): boolean {
  return revisionTags.test(json);
}

/** Revisions of one unit, per layer. */
type UnitRevisions = { readonly [Kind in FormulaRevisionKind]: FormulaRevision | undefined };

/**
 * Lists the changes inside a formula in reading order.
 * @param formula - Formula in either spelling of its revisions.
 * @returns Changes; content deleted from a pending insertion names that insertion.
 */
export function listOmmlRevisions(formula: OmmlElement): readonly FormulaChange[] {
  const normal = normalizeOmmlRevisions(formula);
  const found: { readonly revision: FormulaRevision; readonly insertion: FormulaRevision | null; readonly units: Set<number> }[] = [];
  readUnits(normal).forEach((unit, index) => {
    const { insertion, deletion, format } = unit;
    const content = deletion ?? insertion;
    const members: (readonly [FormulaRevision, FormulaRevision | null])[] = [];
    if (content !== undefined) members.push([content, deletion === undefined ? null : insertion ?? null]);
    if (format !== undefined) members.push([format, null]);
    for (const [revision, inner] of members) {
      const known = found.find(item => item.revision === revision && item.insertion === inner);
      if (known === undefined) found.push({ revision, insertion: inner, units: new Set([index]) });
      else known.units.add(index);
    }
  });
  const last = lastUnit(normal);
  return found.map(({ revision, insertion, units }) => ({
    revision, insertion, latex: revision.kind === "format" ? "" : latexOf(normal, units), first: units.has(0), last: units.has(last)
  }));
}

/**
 * @param formula - Normalized formula, or one inside it.
 * @returns Index of the unit it ends with, which for a structure is its symbols; -1 without content.
 */
function lastUnit(formula: OmmlElement): number {
  const children = childrenOf(formula);
  const end = children.map(node => tagOf(node) !== undefined && !isProperties(node)).lastIndexOf(true);
  if (end < 0) return -1;
  const before = readUnits(withChildren(formula, children.slice(0, end))).length, own = children[end] as OmmlElement;
  return before + (tagOf(own) === "m:oMath" ? lastUnit(own) : 0);
}

/**
 * Accepts or rejects revisions inside a formula. When a structure goes, content in it that stays moves out of it. A
 * structure whose symbols carry no revision stays even when emptied, as in Word.
 * @param formula - Formula in either spelling of its revisions.
 * @param decide - Decision by {@link FormulaRevision.key}.
 * @returns Settled formula, or null when nothing is left of it.
 */
export function settleOmmlRevisions(formula: OmmlElement, decide: FormulaRevisionDecision): OmmlElement | null {
  const normal = normalizeOmmlRevisions(formula);
  const units = readUnits(normal);
  return settleOmml(normal, (index) => {
    const unit = units[index]!;
    /** @param revision - Revision of the unit. @returns Its decision. */
    const decided = (revision: FormulaRevision | undefined) => revision === undefined ? undefined : decide(revision.key);
    const insertion = decided(unit.insertion), deletion = decided(unit.deletion);
    return insertion === false || deletion === true
      ? null
      : { insertion: insertion === undefined, deletion: deletion === undefined, format: decided(unit.format) };
  });
}

/**
 * @param formula - Normalized formula.
 * @param units - Units to keep.
 * @returns LaTeX of only those units.
 */
function latexOf(formula: OmmlElement, units: ReadonlySet<number>): string {
  const only = settleOmml(formula, index => units.has(index) ? { insertion: false, deletion: false } : null);
  const decoded = only === null ? undefined : decodeOmml(only);
  return decoded?.ok === true ? decoded.latex : "";
}

/**
 * Finds the revision of every unit. Insertions, deletions and formatting each form a layer in which neighbouring
 * units by the same author at the same time are one revision, since Word numbers each unit apart; units with the
 * same number are one revision wherever they are.
 * @param formula - Normalized formula.
 * @returns Revisions by unit index.
 */
export function readUnits(formula: OmmlElement): readonly UnitRevisions[] {
  const units: RevisedUnit[] = [];
  settleOmml(formula, (_index, unit) => {
    units.push(unit);
    return keptUnit;
  });
  const revisions: FormulaRevision[] = [];
  const [insertion, deletion, format] = (["insertion", "deletion", "format"] as const).map((kind) => {
    let last: FormulaRevision | undefined;
    return units.map(unit => last = unit[kind] === undefined ? undefined : findRevision(kind, unit[kind], last, revisions));
  }) as [(FormulaRevision | undefined)[], (FormulaRevision | undefined)[], (FormulaRevision | undefined)[]];
  return units.map((_unit, index) => ({ insertion: insertion[index], deletion: deletion[index], format: format[index] }));
}

/**
 * @param kind - Layer.
 * @param attributes - Attributes of the revision element.
 * @param last - Revision of the unit before.
 * @param revisions - Revisions found so far, extended when this is a new one.
 * @returns Revision the attributes belong to.
 */
function findRevision(
  kind: FormulaRevisionKind, attributes: RevisionAttributes, last: FormulaRevision | undefined, revisions: FormulaRevision[]
): FormulaRevision {
  const id = attributes["@_w:id"] || null, author = attributes["@_w:author"] || null, date = attributes["@_w:date"] || null;
  /** @param own - Known revision. @returns Whether it is of this layer, author and time. */
  const isSame = (own: FormulaRevision) => own.kind === kind && own.author === author && own.date === date;
  if (last !== undefined && isSame(last)) return last;
  const known = revisions.find(own => id !== null && own.id === id && isSame(own));
  if (known !== undefined) return known;
  const revision = { kind, key: [kind, id ?? `#${revisions.length}`, author ?? "", date ?? ""].join("\n"), id, author, date };
  revisions.push(revision);
  return revision;
}

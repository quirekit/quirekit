import type { OmmlElement, OmmlNode, OmmlRunStyle } from "../types";
import { element, properties, property, run } from "../xml/build";
import type { CharacterClass } from "./characters";

/** Zero-width content that keeps Word from drawing an empty box where the original shows nothing. */
export const nothing = run("\u200b");

/** One unit of a line while bases, operands and names are being matched up. */
export interface Atom {
  /** Part it plays: a character class, a function name, or an operator whose operand follows it. */
  readonly kind: CharacterClass | "function" | "operator" | "leading";
  /** Text of an atom that is a single run, merged with its neighbors in the end. */
  readonly text?: { readonly value: string; readonly style: OmmlRunStyle } | undefined;
  /** Encoded content of every other atom. */
  readonly nodes?: readonly OmmlNode[] | undefined;
  /** Whether it is a delimited structure, which ends the argument of a function. */
  readonly fenced?: boolean | undefined;
  /** Primes attached to a character, which a following subscript shares a base with. */
  readonly primed?: { readonly base: Atom; readonly primes: string } | undefined;
  /** Scripts waiting for the base that follows them. */
  readonly scripts?: Scripts | undefined;
  /** Completes an operator with its operand. */
  readonly complete?: ((operand: readonly OmmlNode[]) => OmmlElement) | undefined;
}

/** Encoded scripts of one structure. */
export interface Scripts {
  /** Lower script. */
  readonly sub?: readonly OmmlNode[] | undefined;
  /** Upper script. */
  readonly sup?: readonly OmmlNode[] | undefined;
}

/**
 * Wraps encoded content.
 * @param nodes - Content.
 * @param fenced - Whether it is a delimited structure.
 * @returns Operand atom.
 */
export function operand(nodes: readonly OmmlNode[], fenced = false): Atom {
  return { kind: "operand", nodes, fenced };
}

/**
 * Writes atoms, joining neighboring runs of one style.
 * @param atoms - Matched atoms.
 * @returns Formula content.
 */
export function write(atoms: readonly Atom[]): OmmlNode[] {
  const nodes: OmmlNode[] = [];
  let pending: { value: string; style: OmmlRunStyle; key: string } | undefined;
  const flush = (): void => {
    if (pending !== undefined && pending.value !== "") nodes.push(run(pending.value, pending.style));
    pending = undefined;
  };
  for (const atom of atoms) {
    if (atom.text === undefined) {
      flush();
      nodes.push(...atom.nodes ?? []);
      continue;
    }
    const key = JSON.stringify(atom.text.style);
    if (pending?.key === key) pending.value += atom.text.value;
    else {
      flush();
      pending = { ...atom.text, key };
    }
  }
  flush();
  return nodes;
}

/**
 * Attaches scripts to a base.
 * @param base - Base content.
 * @param scripts - At least one script.
 * @returns Script structure.
 */
export function attach(base: readonly OmmlNode[], scripts: Scripts): OmmlElement {
  const kind = scripts.sub === undefined ? "sSup" : scripts.sup === undefined ? "sSub" : "sSubSup";
  return element(`m:${kind}`, [properties(`m:${kind}Pr`), element("m:e", base),
    ...(scripts.sub === undefined ? [] : [element("m:sub", scripts.sub)]), ...(scripts.sup === undefined ? [] : [element("m:sup", scripts.sup)])]);
}

/**
 * Matches scripts with the bases that follow them, then names and operators with their operands.
 * @param atoms - Atoms in reading order.
 * @returns Atoms without open ends.
 */
export function settle(atoms: readonly Atom[]): Atom[] {
  return takeOperands(placeLeadingScripts(atoms));
}

/**
 * Resolves scripts that stand before their base.
 * @param atoms - Atoms in reading order.
 * @returns Atoms without pending scripts.
 */
function placeLeadingScripts(atoms: readonly Atom[]): Atom[] {
  const result: Atom[] = [];
  for (let index = 0; index < atoms.length; index++) {
    const atom = atoms[index]!, scripts = atom.scripts;
    if (scripts === undefined) { result.push(atom); continue; }
    const next = atoms[index + 1], previous = result.at(-1);
    if (next?.kind === "operand") {
      result.push(operand([element("m:sPre", [properties("m:sPrePr"), element("m:sub", scripts.sub ?? [nothing]),
        element("m:sup", scripts.sup ?? [nothing]), element("m:e", write([next]))])]));
      index++;
    } else if (previous?.kind === "operand" || previous?.kind === "close") {
      // Authors also used the leading form after a base; Word converts it to ordinary scripts.
      result[result.length - 1] = { ...operand([attach(write([previous]), scripts)]), kind: previous.kind };
    } else result.push(operand([attach([nothing], scripts)]));
  }
  return result;
}

/**
 * Gives function names and large operators the operand that follows them, from the last one backwards.
 * @param atoms - Atoms in reading order.
 * @returns Atoms in which every name and operator is complete.
 */
function takeOperands(atoms: readonly Atom[]): Atom[] {
  const rest = [...atoms];
  for (let index = rest.length - 1; index >= 0; index--) {
    const atom = rest[index]!;
    if (atom.kind !== "function" && atom.kind !== "operator") continue;
    const start = index + 1 + rest.slice(index + 1).findIndex(item => item.kind !== "space");
    const end = start <= index ? index + 1 : atom.kind === "function" ? argumentEnd(rest, start) : operandEnd(rest, start);
    const content = end > start && start > index ? write(rest.slice(start, end)) : [];
    if (atom.kind === "operator") rest.splice(index, end > start ? end - index : 1, operand([atom.complete!(content)]));
    // A name without an argument is ordinary text, as in Word's own conversion.
    else if (content.length === 0) rest[index] = { ...atom, kind: "operand" };
    else rest.splice(index, end - index, operand([element("m:func", [properties("m:funcPr"), element("m:fName", write([atom])), element("m:e", content)])]));
  }
  return rest;
}

/**
 * Finds the end of a function argument: one bracketed group, or the factors up to the next operator.
 * @param atoms - Atoms of the line.
 * @param start - First atom after the name.
 * @returns End, equal to the start when there is no argument.
 */
function argumentEnd(atoms: readonly Atom[], start: number): number {
  if (atoms[start]?.kind === "open") return closing(atoms, start) ?? start;
  if (atoms[start]?.fenced === true) return start + 1;
  let end = start;
  while (atoms[end]?.kind === "operand" && atoms[end]!.fenced !== true) end++;
  return end;
}

/**
 * Finds the end of the term a large operator applies to.
 * @param atoms - Atoms of the line.
 * @param start - First atom after the operator.
 * @returns End, equal to the start when there is no term.
 */
function operandEnd(atoms: readonly Atom[], start: number): number {
  let end = start;
  while (end < atoms.length) {
    const { kind } = atoms[end]!;
    if (kind === "open") {
      const close = closing(atoms, end);
      if (close === undefined) break;
      end = close;
    } else if (kind === "operand" || kind === "multiplicative" || (kind === "space" && end > start)) end++;
    else break;
  }
  while (end > start && atoms[end - 1]!.kind === "space") end--;
  return end;
}

/**
 * Finds the bracket that closes a typed bracket.
 * @param atoms - Atoms of the line.
 * @param start - Opening bracket.
 * @returns Position after the closing bracket, or undefined when it is missing.
 */
function closing(atoms: readonly Atom[], start: number): number | undefined {
  let depth = 0;
  for (let index = start; index < atoms.length; index++) {
    if (atoms[index]!.kind === "open") depth++;
    else if (atoms[index]!.kind === "close" && --depth === 0) return index + 1;
  }
  return undefined;
}

/**
 * Builds a property whose presence turns something on.
 * @param tag - Qualified tag.
 * @param on - Whether to write it.
 * @returns Property, or undefined.
 */
export function flag(tag: string, on: boolean): OmmlElement | undefined {
  return on ? property(tag, "1") : undefined;
}

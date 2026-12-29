import type { OmmlNode } from "../types";
import { element, properties, property, run } from "../xml/build";
import { delimiterProperties } from "../encode/structures";
import { attach, flag, nothing, operand, write, type Atom, type Scripts } from "./atoms";
import type { LineConverter } from "./lines";
import { box, group } from "./marks";
import { interpret, type Structure } from "./templates";
import { MtefProblem, type MtefLine, type MtefTemplate } from "./types";

/** Greek capitals authors typed in place of the operators they resemble. */
const lookalikes: Readonly<Record<string, string>> = { "\u03a3": "\u2211", "\u03a0": "\u220f" };

/** Characters Word enlarges as operators. */
const largeOperator = /^[\u220f-\u2211\u222b-\u2233\u22c0-\u22c3\u2a00-\u2a1c]$/u;

/**
 * Converts one structure and adds it to the line.
 * @param converter - Converts the slots.
 * @param template - Recorded structure.
 * @param atoms - Line so far, whose last atom may become a base.
 */
export function applyTemplate(converter: LineConverter, template: MtefTemplate, atoms: Atom[]): void {
  const structure = interpret(template, converter.generation);
  if (structure === undefined) throw new MtefProblem("structure", String(template.selector));
  const { slots } = template;
  const content = (index: number): OmmlNode[] => converter.line(slots[index]);
  switch (structure.kind) {
    case "fence":
      atoms.push(operand([element("m:d", [delimiterProperties(structure.open, structure.close), element("m:e", content(0))])], true));
      return;
    case "root": atoms.push(operand([filled(slots[1])
      ? element("m:rad", [properties("m:radPr"), element("m:deg", content(1)), element("m:e", content(0))])
      : element("m:rad", [properties("m:radPr", property("m:degHide", "1")), element("m:deg"), element("m:e", content(0))])]));
      return;
    case "fraction": atoms.push(operand([element("m:f", [
      properties("m:fPr", structure.type === undefined ? undefined : property("m:type", structure.type)), element("m:num", content(0)), element("m:den", content(1))])]));
      return;
    case "scripts": case "leading-scripts": addScripts(readScripts(converter, slots[0], slots[1]), structure.kind === "leading-scripts", atoms); return;
    case "bar": atoms.push(operand(bar(content(0), structure.side, structure.double))); return;
    case "arrow": atoms.push(arrow(converter, structure, slots)); return;
    case "operator": atoms.push(...operator(converter, structure, template)); return;
    case "limit": atoms.push(limit(converter, slots)); return;
    case "brace": {
      const base = [group(content(0), structure.character, structure.side)];
      atoms.push(operand(filled(slots[1]) ? [annotate(base, content(1), structure.side)] : base));
      return;
    }
    case "over": {
      const base = content(0);
      // An accent sits on one character; longer content takes the stretching form.
      const short = structure.wide === "" || (slots[0]?.items.length ?? 0) <= 1;
      atoms.push(operand([short ? element("m:acc", [properties("m:accPr", property("m:chr", structure.accent)), element("m:e", base)])
        : group(base, structure.wide, "above")]));
      return;
    }
    case "under": atoms.push(operand([group(content(0), structure.wide, "below")])); return;
    case "bra-ket": atoms.push(braKet(content(0), content(1), slots)); return;
    case "corner": atoms.push(operand([box(content(0), { top: true, right: true })])); return;
    case "strike": atoms.push(operand([box(content(0), {}, structure)])); return;
    case "box": atoms.push(operand([box(content(0), structure)])); return;
    case "long-division": throw new MtefProblem("long-division");
  }
}

/** @param line - Slot. @returns Whether it shows anything. */
function filled(line: MtefLine | undefined): line is MtefLine {
  return line !== undefined && line.items.length > 0;
}

/**
 * Converts a pair of script slots.
 * @param converter - Converts the slots.
 * @param sub - Lower slot.
 * @param sup - Upper slot.
 * @returns Scripts without the empty ones, which show nothing in the original.
 */
function readScripts(converter: LineConverter, sub: MtefLine | undefined, sup: MtefLine | undefined): Scripts {
  return { ...(filled(sub) ? { sub: converter.line(sub) } : {}), ...(filled(sup) ? { sup: converter.line(sup) } : {}) };
}

/**
 * Attaches scripts to the atom before them, or leaves them waiting for the next one.
 * @param scripts - Converted scripts.
 * @param leading - Whether the structure is meant to stand before its base.
 * @param atoms - Line so far.
 */
function addScripts(scripts: Scripts, leading: boolean, atoms: Atom[]): void {
  if (scripts.sub === undefined && scripts.sup === undefined) return;
  const base = atoms.at(-1);
  if (leading || base === undefined || !["operand", "function", "close"].includes(base.kind)) {
    atoms.push({ kind: "leading", scripts });
    return;
  }
  // A prime and the subscript after it belong to one base.
  const shared = base.primed !== undefined && scripts.sup === undefined ? base.primed : undefined;
  atoms[atoms.length - 1] = { kind: base.kind, nodes: [shared === undefined ? attach(write([base]), scripts)
    : attach(write([shared.base]), { sub: scripts.sub, sup: [run(shared.primes)] })] };
}

/**
 * Draws one or two bars.
 * @param content - Content.
 * @param side - Where the bars go.
 * @param double - Whether there are two.
 * @returns Barred content.
 */
function bar(content: readonly OmmlNode[], side: "above" | "below", double: boolean): OmmlNode[] {
  const barred = element("m:bar", [properties("m:barPr", property("m:pos", side === "above" ? "top" : "bot")), element("m:e", content)]);
  return double ? bar([barred], side, false) : [barred];
}

/**
 * Puts a label over or under content.
 * @param base - Content.
 * @param label - Label.
 * @param side - Where it goes.
 * @returns `m:limUpp` or `m:limLow`.
 */
function annotate(base: readonly OmmlNode[], label: readonly OmmlNode[], side: "above" | "below"): OmmlNode {
  const tag = side === "above" ? "m:limUpp" : "m:limLow";
  return element(tag, [properties(`${tag}Pr`), element("m:e", base), element("m:lim", label)]);
}

/**
 * Builds an arrow that stretches to its labels.
 * @param converter - Converts the slots.
 * @param arrow - Arrow character and label side.
 * @param slots - One slot, or the upper and the lower one.
 * @returns Relation atom.
 */
function arrow(converter: LineConverter, { character, bottomOnly }: Extract<Structure, { kind: "arrow" }>, slots: readonly MtefLine[]): Atom {
  const single = slots.length < 2;
  const upper = single && bottomOnly ? undefined : slots[0], lower = single ? bottomOnly ? slots[0] : undefined : slots[1];
  if (!filled(upper) && !filled(lower)) return { kind: "relation", text: { value: { "\u2190": "\u27f5", "\u2192": "\u27f6", "\u2194": "\u27f7" }[character] ?? character, style: {} } };
  if (!filled(upper)) {
    return { kind: "relation", nodes: [element("m:groupChr", [
      properties("m:groupChrPr", property("m:chr", character), property("m:pos", "top")), element("m:e", converter.line(lower))])] };
  }
  const labeled = element("m:groupChr", [properties("m:groupChrPr", property("m:chr", character), property("m:vertJc", "bot")), element("m:e", converter.line(upper))]);
  return { kind: "relation", nodes: [filled(lower) ? annotate([labeled], converter.line(lower), "below") : labeled] };
}

/**
 * Builds a large operator, or scripts around content used as one.
 * @param converter - Converts the slots.
 * @param structure - Operator and limit placement.
 * @param template - Slots: operand, lower limit, upper limit and, for operators typed by the author, the operator.
 * @returns The operator, followed by its operand when the base is ordinary content.
 */
function operator(converter: LineConverter, structure: Extract<Structure, { kind: "operator" }>, { slots }: MtefTemplate): Atom[] {
  const typed = structure.character === undefined && slots[3] !== undefined ? converter.atoms(slots[3]) : undefined;
  const name = typed === undefined ? undefined : typed.length === 1 ? typed[0]!.text?.value ?? "" : "";
  const character = structure.character ?? lookalikes[name ?? ""] ?? name ?? "";
  const { sub, sup } = readScripts(converter, slots[1], slots[2]);
  const operandAtoms = slots[0] === undefined ? [] : converter.atoms(slots[0]);
  if (!largeOperator.test(character)) {
    const base = typed === undefined || typed.length === 0 ? [nothing] : write(typed);
    let nodes: readonly OmmlNode[] = base;
    if (!structure.stacked) nodes = sub === undefined && sup === undefined ? base : [attach(base, { sub, sup })];
    else {
      if (sub !== undefined) nodes = [annotate(nodes, sub, "below")];
      if (sup !== undefined) nodes = [annotate(nodes, sup, "above")];
    }
    return [operand(nodes), ...operandAtoms];
  }
  const complete = (content: readonly OmmlNode[]) => element("m:nary", [
    properties("m:naryPr", character === "\u222b" ? undefined : property("m:chr", character), property("m:limLoc", structure.stacked ? "undOvr" : "subSup"),
      flag("m:subHide", sub === undefined), flag("m:supHide", sup === undefined)),
    element("m:sub", sub ?? []), element("m:sup", sup ?? []), element("m:e", content)]);
  // An empty operand slot means the author typed the operand after the structure.
  return operandAtoms.length > 0 ? [operand([complete(write(operandAtoms))])] : [{ kind: "operator", complete }];
}

/**
 * Builds limits under or over content; a function name with limits stays a name.
 * @param converter - Converts the slots.
 * @param slots - Content, lower limit and upper limit.
 * @returns Atom of the same kind as its content.
 */
function limit(converter: LineConverter, slots: readonly MtefLine[]): Atom {
  const atoms = slots[0] === undefined ? [] : converter.atoms(slots[0]);
  // A lone name has already been reduced to ordinary text because nothing follows it inside the slot.
  const name = slots[0]?.items.every(item => item.kind === "character" && item.style.role === "function") === true && atoms.length === 1;
  let nodes = write(atoms);
  if (filled(slots[1])) nodes = [annotate(nodes, converter.line(slots[1]), "below")];
  if (filled(slots[2])) nodes = [annotate(nodes, converter.line(slots[2]), "above")];
  return { kind: name ? "function" : "operand", nodes };
}

/**
 * Builds a bra, a ket or both.
 * @param left - Left part.
 * @param right - Right part.
 * @param slots - Recorded slots, which tell the parts present.
 * @returns Delimited atom.
 */
function braKet(left: readonly OmmlNode[], right: readonly OmmlNode[], slots: readonly MtefLine[]): Atom {
  const hasLeft = slots[0]?.absent === false, hasRight = slots[1]?.absent === false;
  return operand([element("m:d", [delimiterProperties(hasLeft ? "\u27e8" : "|", hasRight ? "\u27e9" : "|"),
    ...(hasLeft ? [element("m:e", left)] : []), ...(hasRight ? [element("m:e", right)] : [])])], true);
}

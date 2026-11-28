import type { XsdElement, XsdParticle } from "./types";

/** One automaton state with epsilon and element-labelled transitions. */
interface State {
  /** Epsilon successors. */
  readonly epsilon: number[];
  /** Successors reached by consuming one element with the given name. */
  readonly edges: { readonly name: string; readonly to: number }[];
}

/** Nondeterministic automaton compiled from one content model. */
interface ContentAutomaton {
  /** All states; index is the state ID. */
  readonly states: readonly State[];
  /** Initial state. */
  readonly start: number;
  /** Accepting state. */
  readonly accept: number;
  /** Declaration for each element name the model allows. */
  readonly declarations: ReadonlyMap<string, XsdElement>;
}

/** Result of matching a child-name sequence against a content model. */
export type ContentMatch =
  | {
      /** Match discriminator. */
      readonly ok: true;
      /** Declaration matched by each child, in order. */
      readonly declarations: readonly XsdElement[];
    }
  | {
      /** Match discriminator. */
      readonly ok: false;
      /** Index of the first child that cannot be accepted; equals the child count when children are missing. */
      readonly index: number;
      /** Element names the model would accept at that point. */
      readonly expected: readonly string[];
    };

const automata = new WeakMap<XsdParticle, ContentAutomaton>();

/**
 * Matches the names of an element's children against a content model.
 *
 * The model is compiled once into a Thompson automaton; matching tracks every
 * reachable state, so sequences, choices and occurrence bounds need no backtracking.
 *
 * @param particle - Content model particle.
 * @param names - Child element names; foreign-namespace children use `{uri}local`.
 * @returns Matched declarations, or the first failing position with what was expected.
 */
export function matchContent(particle: XsdParticle, names: readonly string[]): ContentMatch {
  let automaton = automata.get(particle);
  if (!automaton) {
    automaton = compileAutomaton(particle);
    automata.set(particle, automaton);
  }

  let current = closure(automaton, [automaton.start]);

  for (let index = 0; index < names.length; index += 1) {
    const next = new Set<number>();

    for (const state of current) {
      for (const edge of automaton.states[state]!.edges) {
        if (edge.name === names[index]) {
          next.add(edge.to);
        }
      }
    }
    if (next.size === 0) {
      return { ok: false, index, expected: expectedNames(automaton, current) };
    }

    current = closure(automaton, [...next]);
  }
  if (!current.has(automaton.accept)) {
    return { ok: false, index: names.length, expected: expectedNames(automaton, current) };
  }
  return { ok: true, declarations: names.map(name => automaton.declarations.get(name)!) };
}

/**
 * Builds the automaton for a content model.
 *
 * @param particle - Root particle.
 * @returns Compiled automaton.
 */
function compileAutomaton(particle: XsdParticle): ContentAutomaton {
  const states: State[] = [];
  const declarations = new Map<string, XsdElement>();
  const state = (): number => states.push({ epsilon: [], edges: [] }) - 1;
  const link = (from: number, to: number): void => {
    states[from]!.epsilon.push(to);
  };

  // One occurrence of a particle, ignoring its own bounds.
  const once = (item: XsdParticle): [number, number] => {
    const start = state();
    const end = state();

    if (item.kind === "element") {
      if (!declarations.has(item.element.name)) {
        declarations.set(item.element.name, item.element);
      }
      states[start]!.edges.push({ name: item.element.name, to: end });
    } else if (item.kind === "sequence") {
      let cursor = start;
      for (const child of item.items) {
        const [childStart, childEnd] = repeated(child);
        link(cursor, childStart);
        cursor = childEnd;
      }
      link(cursor, end);
    } else {
      for (const child of item.items) {
        const [childStart, childEnd] = repeated(child);
        link(start, childStart);
        link(childEnd, end);
      }
    }
    return [start, end];
  };

  // A particle with its minOccurs/maxOccurs bounds unrolled.
  const repeated = (item: XsdParticle): [number, number] => {
    const start = state();
    let cursor = start;

    for (let count = 0; count < item.min; count += 1) {
      const [itemStart, itemEnd] = once(item);
      link(cursor, itemStart);
      cursor = itemEnd;
    }
    if (item.max === Number.POSITIVE_INFINITY) {
      const loop = state();
      const [itemStart, itemEnd] = once(item);
      link(cursor, loop);
      link(loop, itemStart);
      link(itemEnd, loop);
      cursor = loop;
    } else {
      for (let count = item.min; count < item.max; count += 1) {
        const skip = state();
        const [itemStart, itemEnd] = once(item);
        link(cursor, itemStart);
        link(cursor, skip);
        link(itemEnd, skip);
        cursor = skip;
      }
    }
    return [start, cursor];
  };

  const [start, accept] = repeated(particle);
  return { states, start, accept, declarations };
}

/**
 * Computes the epsilon closure of a state set.
 *
 * @param automaton - Automaton being simulated.
 * @param seeds - States to close over.
 * @returns Every state reachable through epsilon transitions.
 */
function closure(automaton: ContentAutomaton, seeds: readonly number[]): Set<number> {
  const reached = new Set(seeds);
  const stack = [...seeds];

  while (stack.length > 0) {
    for (const next of automaton.states[stack.pop()!]!.epsilon) {
      if (!reached.has(next)) {
        reached.add(next);
        stack.push(next);
      }
    }
  }
  return reached;
}

/**
 * Lists the element names acceptable from a state set.
 *
 * @param automaton - Automaton being simulated.
 * @param current - Closed current state set.
 * @returns Sorted unique element names.
 */
function expectedNames(automaton: ContentAutomaton, current: ReadonlySet<number>): string[] {
  const names = new Set<string>();
  for (const state of current) {
    for (const edge of automaton.states[state]!.edges) {
      names.add(edge.name);
    }
  }
  return [...names].sort();
}

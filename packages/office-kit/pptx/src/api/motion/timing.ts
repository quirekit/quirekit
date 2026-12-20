import { textIteration, updateIteration } from './iteration.ts';
import { knownBookmark, startOn, triggerOf } from './bookmark.ts';
import { cloneElement, type XmlElement } from '../../internal/xml/index.ts';
import { SHAPE_SNAPSHOT, SLIDE_DOCUMENT, type SlideData } from '../_internal-symbols.ts';
import { largestCTnId, readMainSeqLayout } from '../fn/_animation-layout.ts';
import { findSlideTimingElement, groupEndMs, readSlideTiming, readTimingSteps, setGroupStartOffset } from '../fn/_animation-timing.ts';
import { commitSlideData, refreshSlideData } from '../fn/_helpers.ts';
import { findShapeById } from '../fn/shape-slide-read.ts';
import { attr, child, element, findPath, setAttr } from './tree.ts';
import type { EffectTiming, EffectTimingPatch } from './types.ts';

/** @param timing - Timing element. @param id - Effect id. @returns The effect's time node with its ancestors. */
function effectPath(timing: XmlElement, id: number): XmlElement[] | null {
  return findPath(timing, node => node.name?.localName === "cTn" && attr(node, "id") === String(id) && attr(node, "presetClass") !== undefined);
}

/** @param path - Ancestors of an effect. @returns The interactive sequence time node holding it, if any. */
const interactiveOf = (path: readonly XmlElement[]) => path.find(node => node.name?.localName === "cTn" && attr(node, "nodeType") === "interactiveSeq");

/**
 * @param slide - Slide.
 * @param id - Effect id from `getSlideAnimations`.
 * @returns The effect's repeat, rewind and trigger, or null when the slide has no such effect.
 */
export function readEffectTiming(slide: SlideData, id: number): EffectTiming | null {
  const timing = findSlideTimingElement(slide);
  return timing ? readTiming(timing, id) : null;
}

/** @param timing - Timing tree. @param id - Effect id. @returns Options from the same draft. */
function readTiming(timing: XmlElement, id: number): EffectTiming | null {
  const path = timing && effectPath(timing, id);
  const node = path?.at(-1);
  if (!path || !node) return null;
  return timingOfNode(node, interactiveOf(path));
}

/** @param slide - Owning slide. @returns Steps and their timing options, sharing one traversal of the slide. */
export function getSlideAnimationDetails(slide: SlideData) {
  return readSlideTiming(slide).map(({ step, cTn, sequence }) => ({
    step,
    timing: step.id === null ? null : timingOfNode(cTn, step.sequence === "interactiveSeq" ? child(sequence, "cTn") : undefined)
  }));
}

/** @param node - Native effect. @param sequence - Owning interactive sequence. @returns Recognized timing or null. */
function timingOfNode(node: XmlElement, sequence: XmlElement | undefined): EffectTiming | null {
  const count = attr(node, "repeatCount");
  const untilNext = child(node, "endCondLst")?.children.some(cond => attr(cond, "evt") === "onNext") ?? false;
  const repeat = count === "indefinite" ? (untilNext ? "untilNextClick" : "untilEnd") : count && Number(count) > 0 ? Number(count) / 1000 : null;
  const start = sequence ? triggerOf(sequence) : { trigger: null };
  const iteration = textIteration(node);
  return start ? { repeat, ...(iteration && { iteration }), rewind: attr(node, "fill") === "remove", ...start } : null;
}

/**
 * Validate the complete change before publishing a modified timing tree.
 * @param slide - Owning slide.
 * @param id - Unique effect id.
 * @param options - Fields to set.
 * @param apply - False for a command availability check.
 * @returns Whether the requested timing can be represented.
 */
export function writeEffectTiming(slide: SlideData, id: number, options: EffectTimingPatch, apply = true): boolean {
  const existing = findSlideTimingElement(slide);
  if (!existing) return false;
  const step = readTimingSteps(existing).find(item => item.step.id === id)?.step;
  if (!step || !readTiming(existing, id)) return false;
  const { trigger, repeat, bookmark } = options;
  if (bookmark !== undefined && (typeof trigger !== "number" || !knownBookmark(slide, trigger, bookmark))) return false;
  if (typeof repeat === "string" && repeat !== "untilEnd" && repeat !== "untilNextClick") return false;
  if (typeof repeat === "number" && !(repeat >= 0.01 && repeat <= 9999)) return false;
  if (typeof trigger === "number" && (step.targetShapeIds.includes(trigger) || !findShapeById(slide, trigger))) return false;
  const timing = cloneElement(existing);
  const path = effectPath(timing, id)!;
  const node = path.at(-1)!;
  // Only the validated main sequence uses contiguous, absolute group offsets.
  // Leave independent stops, triggers and producer-specific wrappers intact.
  const chained = (options.iteration !== undefined || repeat !== undefined) &&
    step.sequence === 'mainSeq' && readMainSeqLayout(timing, slide) !== null;
  if (options.iteration !== undefined) {
    const shape = step.targetShapeIds.length === 1 ? findShapeById(slide, step.targetShapeIds[0]!) : null;
    if (options.iteration && (!shape?.[SHAPE_SNAPSHOT].text?.trim() || !['entr', 'exit', 'emph'].includes(step.presetClass ?? ''))) return false;
    if (!updateIteration(node, options.iteration)) return false;
  }
  if (options.repeat !== undefined) {
    const endConditions = child(node, "endCondLst")?.children.filter(item => item.kind === "element") ?? [];
    if (endConditions.length && (endConditions.length !== 1 || attr(endConditions[0], "evt") !== "onNext")) return false;
    const repeat = options.repeat;
    setAttr(node, "repeatCount", repeat === null ? null : typeof repeat === "number" ? String(Math.round(repeat * 1000)) : "indefinite");
    node.children = node.children.filter(item => item.kind !== "element" || item.name.localName !== "endCondLst");
    // An effect repeating until the next click ends on the slide's next event; the schema puts the list after stCondLst.
    if (repeat === "untilNextClick") {
      const end = element("endCondLst", {}, [element("cond", { evt: "onNext", delay: "0" }, [element("tgtEl", {}, [element("sldTgt")])])]);
      const at = node.children.findIndex(item => item.kind === "element" && item.name.localName === "stCondLst");
      node.children.splice(at + 1, 0, end);
    }
  }
  if (chained) {
    const groups = path.at(-6)!.children.filter((item): item is XmlElement => item.kind === 'element');
    const current = groups.indexOf(path.at(-5)!);
    if (current < 0) return false;
    for (let i = current + 1; i < groups.length; i++) {
      const delay = groupEndMs(groups[i - 1]!, slide);
      if (delay === null || !setGroupStartOffset(groups[i]!, delay)) return false;
    }
  }
  if (options.rewind !== undefined) setAttr(node, "fill", options.rewind ? "remove" : "hold");
  if (trigger !== undefined && !placeTrigger(timing, id, trigger, bookmark)) return false;
  if (apply) {
    const children = slide[SLIDE_DOCUMENT].root.children;
    children[children.indexOf(existing)] = timing;
    commitSlideData(slide);
    refreshSlideData(slide);
  }
  return true;
}

/** @param timing - Draft. @param id - Effect id. @param trigger - Shape, or null. @param bookmark - Named media position. @returns Whether the slide has the effect. */
function placeTrigger(timing: XmlElement, id: number, trigger: number | null, bookmark?: string): boolean {
  const path = timing && effectPath(timing, id);
  const root = timing && findPath(timing, node => attr(node, "nodeType") === "tmRoot")?.at(-1);
  if (!timing || !path || !root) return false;
  const current = readTiming(timing, id);
  if (current?.trigger === trigger && current.bookmark === bookmark) return true;
  // The effect's own par leaves its click group; an effect heading what remains of the group becomes its click.
  const effect = path.at(-1)!, effectPar = path.at(-2)!;
  if (effectPar.name.localName !== "par" || path.at(-3)?.name.localName !== "childTnLst") return false;
  let next = largestCTnId(timing);
  detach(path.slice(0, -1));
  /** @param start - Indefinite for slide clicks, zero inside a trigger. @returns One click group. */
  const group = (start: string) => element("par", {}, [element("cTn", { id: String(++next), fill: "hold" }, [
    element("stCondLst", {}, [element("cond", { delay: start })]),
    element("childTnLst", {}, [element("par", {}, [element("cTn", { id: String(++next), fill: "hold" }, [
      element("stCondLst", {}, [element("cond", { delay: "0" })]), element("childTnLst", {}, [effectPar])
    ])])])
  ])]);
  setAttr(effect, "nodeType", "clickEffect");
  let sequences = child(root, "childTnLst");
  if (!sequences) root.children.push(sequences = element("childTnLst"));
  if (trigger === null) {
    child(child(mainSequence(sequences, () => String(++next)), "cTn"), "childTnLst")!.children.push(group("indefinite"));
    return true;
  }
  const existing = sequences.children.find(seq => {
    const node = child(seq, "cTn");
    if (!node || attr(node, "nodeType") !== "interactiveSeq") return false;
    const source = triggerOf(node);
    return source?.trigger === trigger && source.bookmark === bookmark;
  });
  if (existing) {
    const list = child(child(existing, "cTn"), "childTnLst");
    if (!list) return false;
    // All effects tied to one bookmark share the same start, unlike successive object clicks.
    if (bookmark) {
      const first = child(child(child(child(list, "par"), "cTn"), "childTnLst"), "par");
      const effects = child(child(first, "cTn"), "childTnLst");
      if (!effects) return false;
      setAttr(effect, "nodeType", "withEffect");
      effects.children.push(effectPar);
    } else list.children.push(group("0"));
    return true;
  }
  const sequenceId = String(++next);
  sequences.children.push(element("seq", { concurrent: "1", nextAc: "seek" }, [
    element("cTn", { id: sequenceId, restart: "whenNotActive", fill: "hold", evtFilter: "cancelBubble", nodeType: "interactiveSeq" }, [
      element("stCondLst", {}, [startOn(trigger, bookmark)]),
      element("endSync", { evt: "end", delay: "0" }, [element("rtn", { val: "all" })]),
      element("childTnLst", {}, [group("0")])
    ]),
    element("nextCondLst", {}, [startOn(trigger, bookmark)])
  ]));
  return true;
}

/**
 * @param sequences - Child list of the root time node.
 * @param id - Gives a new time node id.
 * @returns The slide's main click sequence, created first in the list when the slide has none.
 */
function mainSequence(sequences: XmlElement, id: () => string): XmlElement {
  const found = sequences.children.find(seq => attr(child(seq, "cTn"), "nodeType") === "mainSeq");
  if (found?.kind === "element") return found;
  /** @param evt - Navigation event. @returns Its slide-scoped timing condition. */
  const slideEvent = (evt: string) => element("cond", { evt, delay: "0" }, [element("tgtEl", {}, [element("sldTgt")])]);
  const seq = element("seq", { concurrent: "1", nextAc: "seek" }, [
    element("cTn", { id: id(), dur: "indefinite", nodeType: "mainSeq" }, [element("childTnLst")]),
    element("prevCondLst", {}, [slideEvent("onPrev")]), element("nextCondLst", {}, [slideEvent("onNext")])
  ]);
  sequences.children.unshift(seq);
  return seq;
}

/**
 * Removes the last element of a path and every container it leaves empty, since the schema needs each time node list
 * to hold one; the root time node stays. A click group whose first effect left starts on its next effect.
 * @param path - Ancestors ending with the element to remove.
 */
function detach(path: readonly XmlElement[]): void {
  const sequence = path.findIndex(node => ["mainSeq", "interactiveSeq"].includes(attr(node, "nodeType") ?? ""));
  const clickGroup = sequence >= 0 ? path[sequence + 2] : undefined, groups = sequence >= 0 ? path[sequence + 1] : undefined;
  // Path shape per level: container (par or seq) → cTn → childTnLst → removed element.
  for (let at = path.length - 1; at > 0;) {
    const list = path[at - 1]!;
    list.children = list.children.filter(item => item !== path[at]);
    const owner = path[at - 2];
    if (list.children.some(item => item.kind === "element") || list.name?.localName !== "childTnLst" || !owner || attr(owner, "nodeType") === "tmRoot") break;
    at -= 3;
  }
  if (!clickGroup || !groups?.children.includes(clickGroup)) return;
  const head = findPath(clickGroup, node => attr(node, "presetClass") !== undefined)?.at(-1);
  if (head) setAttr(head, "nodeType", "clickEffect");
}

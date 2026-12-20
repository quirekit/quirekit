import type { ActivityContent, PendingActivityEvent } from "@quirekit/edit-history";
import { mapForward } from "../client/positions/positions";
import { decodeWire } from "../wire/codec";
import type { DeriveOptions, Derivation, EntryFacts, RecordedEntry, RecordKind } from "./types";

/** Entries that read as one record. */
interface Group {
  readonly entries: RecordedEntry[];
  /** Start of the text block, in the document after the group's last entry so far. */
  block: number;
}

/**
 * Derives the collaboration records of a stretch of the log (11.1, 11.2).
 * A pure function of the entries and the time: the same entries give the
 * same records with the same operation ids, so appending them again after a
 * restart is idempotent. Typing by one person in one text block, with gaps
 * of at most the merge window, becomes one record; everything else is one
 * record per entry.
 *
 * @param entries - Entries after the record watermark, in version order.
 * @param options - Document, generation, classifiers and time.
 * @returns Finished records and the new watermark.
 */
export function deriveActivities(entries: readonly RecordedEntry[], options: DeriveOptions): Derivation {
  const window = options.mergeMs ?? 3_000;
  const open = new Map<string, Group>(), finished: Group[] = [];
  let last = (entries[0]?.version ?? 1) - 1;
  for (const entry of entries) {
    last = entry.version;
    const group = open.get(entry.actor), facts = entry.facts;
    const joins = group !== undefined && typing(entry) && facts !== undefined && facts.block >= 0 && group.block === facts.block
      && entry.acceptedAt - group.entries.at(-1)!.acceptedAt <= window;
    if (joins) group.entries.push(entry);
    else {
      if (group !== undefined) { finished.push(group); open.delete(entry.actor); }
      const started: Group = { entries: [entry], block: facts?.block ?? -1 };
      if (typing(entry) && started.block >= 0) open.set(entry.actor, started); else finished.push(started);
    }
    // Open groups follow the document: their block moves with every entry, theirs or others'.
    const deltas = [decodeWire(entry.delta), ...(entry.repair === undefined ? [] : [decodeWire(entry.repair)])];
    for (const pending of open.values()) for (const delta of deltas) pending.block = mapForward(delta, pending.block, -1);
  }
  for (const [actor, group] of open) {
    if (options.now - group.entries.at(-1)!.acceptedAt > window) { finished.push(group); open.delete(actor); }
  }
  const watermark = open.size === 0 ? last : Math.min(...[...open.values()].map((group) => group.entries[0]!.version)) - 1;
  finished.sort((a, b) => a.entries[0]!.version - b.entries[0]!.version);
  return { events: finished.map((group) => toEvent(group, options)), watermark };
}

/** @param entry - Entry. @returns Whether it is plain typing that may merge with its neighbors. */
function typing(entry: RecordedEntry): boolean {
  const input = entry.activity?.input;
  return entry.facts?.text === true && entry.activity?.kind === undefined && (input === undefined || input === "typing");
}

/** @param group - Finished group. @param options - Derivation options. @returns Its record. */
function toEvent(group: Group, options: DeriveOptions): PendingActivityEvent {
  const first = group.entries[0]!, hint = first.activity, facts = first.facts;
  const inserted = group.entries.map((entry) => entry.facts?.inserted ?? "").join(""), deleted = group.entries.map((entry) => entry.facts?.deleted ?? "").join("");
  const kind = kindOf(first, inserted, deleted, options);
  const max = options.maxContent ?? 2_000;
  const content: ActivityContent | undefined = inserted === "" && deleted === "" ? undefined
    : { format: "text", ...(deleted === "" ? {} : { before: deleted.slice(0, max) }), ...(inserted === "" ? {} : { after: inserted.slice(0, max) }), truncated: inserted.length > max || deleted.length > max };
  return {
    documentId: options.documentId, epoch: options.generation,
    // Ids come from the log: the editor's operation id, or the generation and first version.
    operationId: hint?.operation ?? `linear:${options.generation}:${first.version}`,
    actor: { id: first.actor, ...(first.actorName === undefined ? {} : { name: first.actorName }), trust: "verified" },
    source: "human", kind: kind.kind, kindVersion: kind.kindVersion, facts: kind.facts ?? {},
    ...(hint?.occurredAt === undefined ? {} : { occurredAt: new Date(hint.occurredAt).toISOString() }),
    ...(hint?.undoes === undefined ? {} : { related: { undoes: hint.undoes } }),
    ...(facts === undefined ? {} : { target: { scheme: "linear-position", value: { generation: options.generation, version: first.version - 1, from: facts.from, to: facts.to }, quote: (inserted || deleted).slice(0, 64) } }),
    ...(content === undefined ? {} : { content })
  };
}

/**
 * The record kind: undo and redo as such, a proposed kind only when a
 * feature's classifier confirms it or it is a text kind on a text change,
 * then the features' classifiers, then text or a generic document update.
 *
 * @param entry - First entry of the record.
 * @param inserted - Inserted text of the record.
 * @param deleted - Deleted text of the record.
 * @param options - Classifiers.
 * @returns Kind.
 */
function kindOf(entry: RecordedEntry, inserted: string, deleted: string, options: DeriveOptions): RecordKind {
  const hint = entry.activity, facts = entry.facts;
  if (hint?.input === "undo" || hint?.input === "redo") return { kind: hint.input, kindVersion: 1 };
  const recognized = facts === undefined ? null : classify(facts, options);
  if (hint?.kind !== undefined && (recognized?.kind === hint.kind || (hint.kind.startsWith("text.") && facts?.text === true))) return { kind: hint.kind, kindVersion: 1, facts: hint.facts };
  if (recognized !== null) return recognized;
  if (inserted !== "" || deleted !== "") return { kind: textKind(hint?.input, inserted), kindVersion: 1 };
  // Mark and attribute patches without text are formatting; a root change or anything else stays generic.
  if (facts !== undefined && facts.root.length === 0 && facts.added.length === 0 && facts.removed.length === 0) {
    if (facts.marks.length > 0) return { kind: "text.format", kindVersion: 1, facts: { marks: facts.marks } };
    if (facts.attrs.length > 0) return { kind: "block.format", kindVersion: 1, facts: { attrs: facts.attrs } };
  }
  return { kind: "document.update", kindVersion: 1 };
}

/**
 * @param input - Input the editor reported.
 * @param inserted - Inserted text of the record.
 * @returns Text kind: the reported input, else a deletion when nothing was inserted.
 */
function textKind(input: string | undefined, inserted: string): string {
  if (input === "paste" || input === "cut" || input === "drop") return `text.${input}`;
  return inserted === "" ? "text.delete" : "text.edit";
}

/** @param facts - Entry facts. @param options - Classifiers. @returns First recognized kind, or null. */
function classify(facts: EntryFacts, options: DeriveOptions): RecordKind | null {
  for (const classifier of options.classify ?? []) {
    const kind = classifier(facts);
    if (kind !== null) return kind;
  }
  return null;
}

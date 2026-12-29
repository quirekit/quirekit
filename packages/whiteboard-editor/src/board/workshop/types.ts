/** Immutable page comments use an empty object ID for page-level feedback. */
export type Remark = { kind: "comment"; text: string; target: string; author: string; time: number; reply: string };
/** Participants pick one candidate per round and may change or retract their choice. */
export type Poll = { kind: "poll"; id: string; candidates: readonly string[]; until: number };
export type WorkshopEntry =
  | Remark
  | Poll
  | { kind: "vote"; round: string; target: string }
  | { kind: "resolved"; value: boolean };
export type WorkshopRecords = Readonly<Record<string, WorkshopEntry>>;

/**
 * What a node says of itself, as `wordRange` in its schema spec, when it takes no room and marks one end of a range,
 * such as a bookmark. Whatever reads text goes on over such nodes by asking the spec, so that no list of names is
 * needed beside the nodes themselves. The two ends of a range have the same `id` attribute.
 */
export interface WordRangeSpec {
  /** Kind of the range, the same at both ends. */
  readonly kind: string;
  /** Which end the node marks. */
  readonly end: "start" | "end";
  /** Boolean attribute telling that this end stands alone, for a place instead of a range. */
  readonly place?: string;
  /** Whether the range goes where its text is copied or moved to; it does unless this is false. */
  readonly moves?: boolean;
  /** Whether it goes along once all of its text is selected, though the selection stops short of its ends. */
  readonly along?: boolean;
}

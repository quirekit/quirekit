/** One run of consecutive children taken from an origin array. */
export interface QuireChildSpan<Item> {
  /** Objects generated in one frame, carrying the document positions of that frame. */
  readonly source: readonly Item[];
  /** Index of the run's first object in the source. */
  readonly sourceStart: number;
  /** Number of children in the run. */
  readonly count: number;
  /** Current minus origin document position, shared by every child of the run. */
  readonly positionDelta: number;
  /** Current minus origin flow position, shared by every child of the run; zero for children without flow geometry. */
  readonly flowDelta: number;
  /** Current minus origin index in the container, shared by every child of the run; ids end in that index. */
  readonly indexDelta: number;
  /** Whether every child is a stable leaf that a later frame may take without collecting it again. */
  readonly stable: boolean;
}

/** One child as its span holds it, before it is placed at its current position. */
export interface QuireChildSpanOrigin<Item> {
  /** Origin object of the child. */
  readonly item: Item;
  /** Current minus origin document position. */
  readonly positionDelta: number;
  /** Current minus origin flow position. */
  readonly flowDelta: number;
  /** Current minus origin index in the container. */
  readonly indexDelta: number;
  /** Whether the child is a stable leaf. */
  readonly stable: boolean;
}

/** A child range that two span lists hold as the same stable origin objects. */
export interface QuireChildSpanMatch {
  /** First child index of the range in the current list. */
  readonly start: number;
  /** Exclusive end child index of the range in the current list. */
  readonly end: number;
  /** First child index of the same objects in the previous list. */
  readonly previousStart: number;
  /** Position delta of the current list minus that of the previous list. */
  readonly positionDelta: number;
  /** Flow delta of the current list minus that of the previous list. */
  readonly flowDelta: number;
}

/** Last placement of one origin object. */
export interface QuireChildSpanPlacement<Item> {
  /** Position delta the object was placed with. */
  readonly positionDelta: number;
  /** Flow delta the object was placed with. */
  readonly flowDelta: number;
  /** Index delta the object was placed with. */
  readonly indexDelta: number;
  /** Object at that position. */
  readonly item: Item;
}

/** Mutable work counters shared by the span lists of one owner. */
export interface QuireChildSpanWork {
  /** Children placed at a moved position on demand. */
  placed: number;
  /** Complete child arrays built from a span list. */
  arrays: number;
}

/** Services one span list needs to place its children. */
export interface QuireChildSpanListOptions<Item extends object> {
  /**
   * Moves one origin object in the document, in the flow and in its container.
   *
   * @param item - Origin object.
   * @param positionDelta - Delta to add to its document positions.
   * @param flowDelta - Delta to add to its flow positions.
   * @param indexDelta - Delta to add to the child index its ids end in; at least one delta is non-zero.
   * @param index - Current child index of the object in the list.
   * @returns The object at its current position.
   */
  readonly shift: (item: Item, positionDelta: number, flowDelta: number, indexDelta: number, index: number) => Item;
  /** Last placement per origin object; shared by an owner's lists so an unchanged placement keeps its object. */
  readonly placements: WeakMap<Item, QuireChildSpanPlacement<Item>>;
  /** Work counters of the owner. */
  readonly work: QuireChildSpanWork;
}

/**
 * Children of one wide container as runs of origin objects and position deltas.
 *
 * The list is immutable. A child is placed at its current position only when
 * it is read; the complete array is a compatibility view that places them all.
 */
export interface QuireChildSpanList<Item> {
  /** Number of children. */
  readonly length: number;
  /** Runs in child order. */
  readonly spans: readonly QuireChildSpan<Item>[];
  /**
   * @param index - Child index.
   * @returns The child at its current position.
   */
  at(index: number): Item;
  /**
   * @param index - Child index.
   * @returns The child's origin object and delta, without placing it.
   */
  origin(index: number): QuireChildSpanOrigin<Item>;
  /**
   * Visits the parts of the runs that cover a child range, in child order.
   *
   * @param from - First child index.
   * @param to - Exclusive end child index.
   * @param visit - Receives a run, the offset of its first covered child, the covered count and that child's index.
   */
  visitRange(
    from: number,
    to: number,
    visit: (span: QuireChildSpan<Item>, offset: number, count: number, index: number) => void
  ): void;
  /** @returns Every child at its current position; built once and counted. */
  toArray(): readonly Item[];
  /** @returns The complete array when it has been built, otherwise undefined. */
  peekArray(): readonly Item[] | undefined;
}

/** Index of the origin objects that satisfy one position-independent predicate. */
export interface QuireSpanOriginIndex<Item> {
  /**
   * @param source - Origin array, or a plain child array.
   * @returns Ascending indexes of the objects satisfying the predicate, resolved once per array.
   */
  read(source: readonly Item[]): readonly number[];
  /**
   * Visits the child indexes of a span list whose origin objects satisfy the predicate.
   *
   * @param list - Children of a wide container.
   * @param visit - Receives each matching child index in child order.
   */
  visit(list: QuireChildSpanList<Item>, visit: (index: number) => void): void;
}

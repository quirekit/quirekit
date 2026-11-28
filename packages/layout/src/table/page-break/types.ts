/** Space a page part of a table needs around a page break, in CSS pixels. */
export interface QuireTableBreakReserve {
  /** Space to reserve above the part when a page starts with it. */
  readonly lead: number;
  /** Space the part needs below it when a page ends after it. */
  readonly trailing: number;
}

/** Page-start space reserved above a continued table, carried in page continuation state. */
export interface QuireTableBreakLeadState {
  /** Table whose continuation opens the page. */
  readonly tableId: string;
  /** Space reserved above its first part, in CSS pixels. */
  readonly height: number;
}

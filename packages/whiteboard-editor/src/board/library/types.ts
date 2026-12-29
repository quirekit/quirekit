import type { Item } from "../model/types";

/** A reusable group stored independently from a document. */
export interface Asset {
  /** Catalog identity. */ id: string;
  /** Library-specific title. */ name?: string;
  /** Localized catalog category or a personal collection name. */ category?: string | undefined;
  /** Search terms in both languages. */ tags?: string;
  /** Portable shape set. */ elements: readonly Item[];
  /** Local creation time. */ created: number;
  /** Local assets are never published. */ status: "unpublished";
}

export type Design = [zh: string, en: string, elements: Item[]];


import type { QuireAiModelPort } from "../manager/transform/types";

/** One navigable heading grounded in a physical page. */
export interface QuireAiPageOutlineEntry {
  /** Zero-based physical page. */
  readonly page: number;
  /** Plain, concise heading in the page language. */
  readonly title: string;
  /** Depth of the heading, from zero to two. */
  readonly depth: number;
}

/** A read-only outline task backed by the current revision of a paginated document. */
export interface QuireAiPageOutlineRequest {
  /** Total physical pages, including blank pages. */
  readonly pages: number;
  /** Reads the original Unicode of one physical page. */
  readonly readPage: (page: number) => Promise<string>;
  /** Host-supplied completion port shared with other QuireKit model tasks. */
  readonly model: QuireAiModelPort;
  /** Lifetime of the source revision or of an explicit generation. */
  readonly signal: AbortSignal;
}

/** Compact evidence of the sections beginning on a page. */
export interface QuireAiPageExcerpt {
  /** One-based physical page exposed to the model. */
  readonly page: number;
  /** Original text near the start and end of the page. */
  readonly text: string;
}

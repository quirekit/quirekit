import type { ReactNode } from "react";

/** Exactly one host owns a mapped document target, including during lazy loading. */
export interface EmbeddedTask {
  /** Mounted within the current editor's theme and language. */
  view: ReactNode;
  /** Cancel an outstanding selection before installing the next one. */
  close(): void;
}

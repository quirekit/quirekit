import type { Editor } from "@quirekit/core";

/** Read on each file action and again when asynchronous reading completes. */
export interface BlockFileHost {
  /** Canonical document owner. */ editor: Editor;
  /** Mounted file input. */ input: HTMLInputElement | null | undefined;
  /** Original file title. */ title: string;
  /** Whether the host currently allows edits. */ editable: boolean;
  /** Named backup restored. */ rename: (value: string) => void;
  /** Command result or error key. */ feedback: (message: string) => void;
}

/** Display-only file state. The session retains the source document privately. */
export interface BlockFileState {
  /** An accepted replacement is reading the file. */ busy: boolean;
  /** File awaiting explicit permission to replace content. */ pending?: { name: string; backup: boolean };
}

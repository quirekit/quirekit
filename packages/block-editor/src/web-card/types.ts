/** Presentations shared by ordinary inline links and rich web blocks. */
export type BlockWebLinkView = "link" | "title" | "card" | "preview";

/** Portable web metadata retained across presentation changes. */
export interface BlockWebLinkMetadata {
  /** Exact destination owning this metadata. */ readonly url: string;
  /** Authored or host-resolved webpage title. */ readonly title: string;
  /** Optional short summary. */ readonly description: string;
  /** Optional site icon from the metadata provider. */ readonly icon: string;
  /** Optional cover image from the metadata provider. */ readonly cover: string;
  /** Authored preview height in CSS pixels. */ readonly height: number;
}

/** Host actions for the currently mounted web card. */
export interface BlockWebCardHost {
  /** Clipboard writer scoped to the current canonical node. */
  copy: ReturnType<typeof import("@quirekit/ui/shared").createClipboardWriter>["copy"];
  /** Accessible status message, localized when presented. */
  feedback: (message: string) => void;
  /** Recreate the guest frame without changing the source document. */
  reload: () => void;
  /** Reopen the inline link after converting a card. */
  openLink: (editing: boolean) => void;
}

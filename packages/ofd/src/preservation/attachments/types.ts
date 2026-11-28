/** One file attached to a document (GB/T 33190 chapter 20). */
export interface OFDSourceAttachment {
  /** Owning document entry. */
  readonly documentPath: string;
  /** Attachment identifier, unique in its list. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** Declared format, such as a file extension or media type, when given. */
  readonly format?: string;
  /** Declared creation time, as written. */
  readonly creationDate?: string;
  /** Declared last modification time, as written. */
  readonly modificationDate?: string;
  /** Declared size in kilobytes, when given. */
  readonly size?: number;
  /** Whether the attachment is meant to be shown in an attachment list. */
  readonly visible: boolean;
  /** Declared use, `none` when absent. */
  readonly usage: string;
  /** Package path of the attached file, when its location resolves. */
  readonly path?: string;
  /** Whether the package holds the attached file. */
  readonly present: boolean;
}

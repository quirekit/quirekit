/** Editable document information from `DocInfo`; other DocInfo children, such as Creator, are never touched. */
export interface OFDDocumentInfo {
  /** Document title. */
  readonly title?: string;
  /** Author. */
  readonly author?: string;
  /** Subject. */
  readonly subject?: string;
  /** Abstract, shown as the description. */
  readonly abstract?: string;
  /** Keywords in order. */
  readonly keywords?: readonly string[];
  /** Custom properties from `CustomDatas`, in document order; absent when there are none. */
  readonly customData?: readonly OFDDocumentCustomData[];
}

/** One `CustomData` entry: a named custom property of the document. */
export interface OFDDocumentCustomData {
  /** Value of the `Name` attribute. */
  readonly name: string;
  /** Text content. */
  readonly value: string;
}

/** Creation and modification dates declared in `DocInfo`, as written there. */
export interface OFDDocumentDates {
  /** `CreationDate`, such as `2024-01-02`. */
  readonly creationDate?: string;
  /** `ModDate`. */
  readonly modDate?: string;
}

/** Changes only the given document information fields; an empty value or null removes that field. */
export interface OFDSetDocumentInfoChange {
  /** Document-information operation. */
  readonly type: "set-document-info";
  /** Document entry whose DocBody holds the information. */
  readonly documentPath: string;
  /** Fresh 32-digit hexadecimal DocID when deriving an independent document from an editable template. */
  readonly newDocumentId?: string;
  /** Fields to change; omitted fields keep their original bytes. */
  readonly info: {
    readonly [Field in Exclude<keyof OFDDocumentInfo, "customData">]?:
      | OFDDocumentInfo[Field]
      | null;
  } & {
    /** Custom properties to set by name; an empty value or null removes every entry of that name, other entries stay. */
    readonly customData?: Readonly<Record<string, string | null>>;
  };
}

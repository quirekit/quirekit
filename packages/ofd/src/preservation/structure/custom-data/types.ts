/** Declared source custom tag, scoped to one Document part. */
export interface OFDSourceCustomTag {
  /** Identifier from the prose form of a tag list, absent on Appendix A lists. */
  readonly typeId?: string;
  /** Business namespace, or the type identifier when the source declares only TypeID. */
  readonly namespace: string;
  /** Package path of the uninterpreted business data part. */
  readonly filePath: string;
  /** Package path declared for the optional XSD part. */
  readonly schemaPath?: string;
}

/** Page-scoped drawing identifiers in logical order. */
export interface OFDObjectReference {
  /** Page ID in this document. */
  readonly pageRef: string;
  /** Drawing IDs in the order declared by ObjectRef. */
  readonly objectIds: readonly string[];
}

/** A structural group or a leaf whose entire content is provided by existing page objects. */
export interface OFDObjectTagNode {
  /** Local XML name in the tree's namespace. */
  readonly name: string;
  /** Unqualified business attributes. */
  readonly attributes?: Readonly<Record<string, string>>;
  /** Nested groups, mutually exclusive with references. */
  readonly children?: readonly OFDObjectTagNode[];
  /** Leaf contents, potentially spanning multiple pages. */
  readonly references?: readonly OFDObjectReference[];
}

/** A document's object-based semantic tree. */
export interface OFDObjectTags {
  /** Actual XML namespace of the payload, independent of tag-list dialect. */
  readonly namespace: string;
  /** Root with validated references. */
  readonly root: OFDObjectTagNode;
}

/** Attach one new structured tag tree without replacing an existing business payload. */
export interface OFDAddObjectTagsChange extends OFDObjectTags {
  /** Creation operation. */
  readonly type: "add-object-tags";
  /** Document that owns every referenced page. */
  readonly documentPath: string;
  /** Explicitly select the TypeID list dialect. Omit to write the Appendix A NameSpace form. */
  readonly typeId?: string;
}

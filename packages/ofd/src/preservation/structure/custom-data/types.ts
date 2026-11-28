/** Declared source custom tag, scoped to one Document part. */
export interface OFDSourceCustomTag {
  /** Business namespace from the tag's NameSpace attribute. */
  readonly namespace: string;
  /** Package path of the uninterpreted business data part. */
  readonly filePath: string;
  /** Package path declared for the optional XSD part. */
  readonly schemaPath?: string;
}

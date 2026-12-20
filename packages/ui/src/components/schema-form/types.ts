/** Only identity and tree structure participate in duplicate detection. */
export type SchemaIdentityNode = { readonly key: string; readonly children: readonly SchemaIdentityNode[] }
  | { readonly name: string; readonly key?: string | undefined };

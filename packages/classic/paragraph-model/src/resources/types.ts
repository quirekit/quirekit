import type { Node as PMNode, Transaction } from "@quirekit/pm";

/** Any JSON object, such as the attributes of a node or one record of a registry. */
export type WordResourceRecord = Readonly<Record<string, unknown>>;

/** Property names down to a value; `*` goes through every entry of a list or an object. */
export type WordResourcePath = readonly string[];

/** Where a node names a resource. */
export interface WordResourceUse {
  /** Node types that name it. */
  readonly nodes: readonly string[];
  /** Mark types that name it. */
  readonly marks?: readonly string[] | undefined;
  /** Attribute holding the identity. */
  readonly at: WordResourcePath;
  /** Whether only one node may name the same resource here. */
  readonly single?: true | undefined;
  /** @param attrs - Attributes of the node. @returns Whether the node is complete without the resource, so `missing` does not apply. */
  readonly optional?: ((attrs: WordResourceRecord) => boolean) | undefined;
  /** For nodes that repeat the identity elsewhere. @param attrs - Attributes naming a copy. @param id - Its identity. @returns The attributes with the rest changed too. */
  readonly repeats?: ((attrs: WordResourceRecord, id: string) => WordResourceRecord) | undefined;
}

/** Resources that are stories of the document's story store. */
export interface WordStoryPlace {
  /** Kinds of these stories. */
  readonly stories: readonly string[];
}

/** Resources that are records in a document attribute. */
export interface WordRegistryPlace {
  /** Document attribute. */
  readonly attribute: string;
  /** Field of the attribute with the records: a list, or an object by identity. */
  readonly field: string;
  /** Property of a record in a list that identifies it; absent for an object by identity, whose records repeat it in `id`. */
  readonly key?: string | undefined;
  /** @param value - The attribute. @returns The registry it holds, or the one of a document without it. */
  readonly read: (value: unknown) => object;
}

/** What a record needs in turn: a story of one of the kinds, or a record of another resource. */
export type WordResourceHold = { readonly at: WordResourcePath } & (WordStoryPlace | {
  /** Name of the other resource; one no feature of the editor declares is left alone. */
  readonly resource: string;
  /**
   * How closely the two belong together. Absent, the other one comes along. `loose`, it does not come for this, and a copy
   * names the document's own of the same name or nothing. `pair`, both name each other: it comes along, and a copy names it
   * only when it is new too, since the document's own has a partner already.
   */
  readonly tie?: "loose" | "pair" | undefined;
});

/**
 * One kind of content that a node only names, with the content itself kept elsewhere in the document. The core
 * copies, pastes, removes and checks every kind from this description, so a feature writes no code for it.
 */
export interface WordResource {
  /** Name, also the reason code of its problems. */
  readonly name: string;
  /** Where the content is kept; absent when there is only an identity that has to be unique. */
  readonly kept?: WordStoryPlace | WordRegistryPlace | undefined;
  /** Nodes that name it. */
  readonly usedBy: readonly WordResourceUse[];
  /** What its records need in turn. */
  readonly holds?: readonly WordResourceHold[] | undefined;
  /**
   * What pasting does: `each` makes a new one, `shared` uses the document's own when it is the same and adds it under
   * a new identity otherwise, `named` does so too but keeps the name when it is free. A story is the same when its
   * identity and content are. `alike` uses the document's own of the same `label`, whatever it says, and adds it
   * otherwise; nothing checks or removes such a resource. Absent, it stays where it is.
   */
  readonly copies?: "each" | "shared" | "named" | "alike" | undefined;
  /** Name by which `alike` resources of two documents are the same. @param record - Record. @returns Its name. */
  readonly label?: ((record: WordResourceRecord) => string) | undefined;
  /** Another resource in the same document attribute that may not use the same identity. */
  readonly idsWith?: string | undefined;
  /** What a pasted node does when its resource did not come with it: the node goes, or only the value does. Absent, it stays. */
  readonly missing?: "node" | "value" | undefined;
  /** Whether a name without content is a problem of the document. */
  readonly required?: true | undefined;
  /** Whether it goes with the last node that names it. */
  readonly removed?: true | undefined;
  /**
   * Another resource that one node names by the same identity: copies of both get the same new one. Declare this resource
   * before the other.
   */
  readonly sameAs?: string | undefined;
  /** @param attrs - Attributes of the node naming it. @param id - Present identity. @returns A new identity, or null to keep the present one. A story needs none. */
  readonly fresh?: ((attrs: WordResourceRecord, id: string) => string | null) | undefined;
  /** @param value - Record from the clipboard. @returns Whether it can be used. */
  readonly isRecord?: ((value: unknown) => boolean) | undefined;
  /** For records that hold more of their own than the identity. @param record - Copied record. @param id - Its new identity. @returns The new record. */
  readonly renew?: ((record: WordResourceRecord, id: string) => object) | undefined;
  /** For registries that keep more than the records. @param registry - Registry with the record. @param record - Added record. @returns The registry. */
  readonly added?: ((registry: WordResourceRecord, record: WordResourceRecord) => object) | undefined;
  /**
   * For nodes that share one resource in an order of their own, such as linked text boxes. Puts right what an edit left,
   * before resources without a use go; runs when an edit deletes, adds or changes a node that can name the resource.
   * @param tr - Transaction to add the changes to; none when the document is right as it is. @param before - Document before the edit.
   */
  readonly mend?: ((tr: Transaction, before: PMNode) => void) | undefined;
}

/** One place in a document that names a resource. */
export interface WordResourceReference {
  /** Resource named. */
  readonly resource: WordResource;
  /** Its identity. */
  readonly id: string;
}

/** One declared use with the resource it belongs to. */
export interface WordResourceUsage {
  /** Resource. */
  readonly resource: WordResource;
  /** Where it is named. */
  readonly use: WordResourceUse;
}

/** Every declared resource of an editor. */
export interface WordResourceTable {
  /** Resources in declaration order. */
  readonly resources: readonly WordResource[];
  /** Uses by node type name. */
  readonly uses: ReadonlyMap<string, readonly WordResourceUsage[]>;
  /** Uses by mark type name. */
  readonly marks: ReadonlyMap<string, readonly WordResourceUsage[]>;
  /** @param name - Resource name. @returns The resource. */
  readonly named: (name: string) => WordResource;
  /** @param node - Subtree. @returns Whether any node in it names a resource that edits look after, which `alike` ones are not. */
  readonly names: (node: PMNode) => boolean;
}

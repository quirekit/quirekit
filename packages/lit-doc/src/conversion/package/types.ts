import type {
  DocxAllocatedRelationship,
  DocxAllocatedResource,
  DocxCompiledPackagePlan,
  DocxRelationshipReference,
} from '@quirekit/lit-docx-contract'

export type { DocxAllocatedRelationship, DocxAllocatedResource, DocxCompiledPackagePlan }

/** One relationship entry ready to be written into an OPC `.rels` part. */
export interface DocxOpcRelationship {
  /** Part-local relationship identifier allocated by the package resolver. */
  readonly id: string
  /** OOXML relationship type URI. */
  readonly type: string
  /** Part-relative internal path, bookmark fragment, or external URI. */
  readonly target: string
  /** Whether `TargetMode="External"` must be written on the relationship element. */
  readonly external: boolean
}

/** Resolves one symbolic relationship reference into its allocated part-local identifier. */
export type DocxRelationshipReferenceResolver = (reference: DocxRelationshipReference) => string

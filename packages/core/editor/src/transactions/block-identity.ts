import { AttrStep, type Transaction } from "@quirekit/pm";

/** Attribute that keeps a block's interaction identity, filled in after the block is made and again when a document is reopened. */
export const QUIRE_BLOCK_ID_ATTRIBUTE = "blockId";

/**
 * Recognizes initial, non-content block identity allocation by inspecting every step.
 * Arbitrary metadata cannot exempt a content edit from revision compilation.
 * @param transaction - Candidate initial normalization.
 * @returns Whether all steps only fill missing schema-declared interaction IDs.
 */
export function isQuireBlockIdentityInitialization(transaction: Transaction): boolean {
  return transaction.steps.length > 0 && transaction.steps.every((step, index) => {
    if (!(step instanceof AttrStep) || step.attr !== QUIRE_BLOCK_ID_ATTRIBUTE || typeof step.value !== "string" || !step.value) return false;
    const node = transaction.docs[index]?.nodeAt(step.pos);
    return node !== undefined && node !== null && QUIRE_BLOCK_ID_ATTRIBUTE in node.attrs && node.attrs[QUIRE_BLOCK_ID_ATTRIBUTE] === null;
  });
}

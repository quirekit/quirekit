import { readSignatureDeclarations, readSignatureDescription } from "./description";
import type { OFDSignatureEntrySource, OFDSignatureProtection } from "./types";

/**
 * Lists the package files each signature protects, as its description's `References` name them (GB/T 33190 18.2).
 * Signature files do not change while a document is edited, so a host reads this once per verification report and
 * compares it with the entries a save would rewrite. Signatures whose description cannot be read are left out.
 * @param source - Package, including unsaved edits.
 * @returns One entry per readable signature, in list order.
 */
export function readOFDSignatureProtection(
  source: OFDSignatureEntrySource
): readonly OFDSignatureProtection[] {
  const found: OFDSignatureProtection[] = [];
  for (const declaration of readSignatureDeclarations(source)) {
    if (declaration.error || !declaration.signaturePath) {
      continue;
    }
    try {
      const description = readSignatureDescription(source, declaration.signaturePath);
      found.push(
        Object.freeze({
          id: declaration.id,
          signaturePath: declaration.signaturePath,
          paths: Object.freeze([
            ...new Set(description.references.map(reference => reference.path))
          ])
        })
      );
    } catch {
      /* An unreadable description is reported by verification; it protects nothing that can be compared. */
    }
  }
  return Object.freeze(found);
}

/**
 * Picks the signatures whose protected files include an entry a save would rewrite.
 * @param protection - Protected files per signature.
 * @param pending - Entries the save rewrites.
 * @returns Signature description paths of the signatures the save would break.
 */
export function ofdSignaturesBrokenBy(
  protection: readonly OFDSignatureProtection[],
  pending: readonly string[]
): ReadonlySet<string> {
  const rewritten = new Set(pending);
  const broken = new Set<string>();

  for (const signature of protection) {
    if (signature.paths.some(path => rewritten.has(path))) {
      broken.add(signature.signaturePath);
    }
  }
  return broken;
}

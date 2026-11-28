import { ofdNamespace } from "./parse";
import type { SourceElement } from "./types";

/**
 * Names new OFD elements with the `ofd` prefix GB/T 33190 7.1 requires. Inside a parent already using that prefix the
 * name needs no declaration; under a parent in the default namespace the new element declares the prefix itself, so
 * the existing content is not rewritten.
 * @param parent - Element the new XML goes into.
 * @returns Qualified name for a local name, with the prefix declaration on an opening tag when one is needed.
 */
export function ofdElementName(
  parent: SourceElement
): (local: string, opening?: boolean) => string {
  const declared = parent.name.startsWith("ofd:");
  return (local, opening = true) =>
    `ofd:${local}${opening && !declared ? ` xmlns:ofd="${ofdNamespace}"` : ""}`;
}

/**
 * @param local - Local name.
 * @returns The `ofd`-prefixed name, for elements inside an element that already uses it.
 */
export const ofdChildName = (local: string): string => `ofd:${local}`;

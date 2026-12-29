import { v4 } from "uuid";

/** @returns A new OFD document identity, encoded without UUID separators as required by table 4. */
export function createDocumentId(): string {
  return v4().replaceAll("-", "");
}

import type { QuireJSONContent } from "@quirekit/core";
import { docx } from "@quirekit/lit-docx-contract";
import { normalizeLinkHref } from "./href";

type QuireMark = NonNullable<QuireJSONContent["marks"]>[number];

/** Bidirectional DOCX codec owned by the safe-link mark extension. */
export const linkDocxCodec = docx.codec.mark<QuireMark>({
  id: "extension.link",
  modelType: "link",
  import: {
    from: "link",
    convert: ({ mark, path, lossPolicy, report }) => {
      const href = normalizeLinkHref(mark.attrs?.href);
      if (href !== null) {
        // Source hyperlink attributes ride in the Classic-only preservation attribute; other schemas ignore it.
        const sourceAttributes = readSourceAttributes(mark.attrs?.sourceAttributes);
        return [{ type: "link", attrs: { href, ...(sourceAttributes === null ? {} : { litAstMarkAttrs: { sourceAttributes } }) } }];
      }
      if (lossPolicy === "strict") {
        throw new Error(`Unsafe LitAST link target at ${path}.attrs.href.`);
      }
      report({
        code: "unsafe-link-dropped",
        message: "Dropped an unsafe LitAST link mark while retaining its text.",
        schemaField: "link.href",
        sourceField: "marks.link.attrs.href",
        severity: "error",
        disposition: "unsupported"
      });
      return [];
    }
  },
  export: {
    convert: ({ mark, path, lossPolicy, report, docx: api }) => {
      const href = normalizeLinkHref(mark.attrs?.href);
      if (href !== null) {
        const preserved = mark.attrs?.litAstMarkAttrs;
        const sourceAttributes = readSourceAttributes(
          preserved !== null && typeof preserved === "object" ? (preserved as Record<string, unknown>).sourceAttributes : undefined
        );
        return [sourceAttributes === null
          ? api.marks.link({ href })
          : { type: "link", attrs: { href, sourceAttributes } }];
      }
      if (lossPolicy === "strict") {
        throw new Error(`Unsafe Quire link target at ${path}.attrs.href.`);
      }
      report({
        code: "unsafe-link-dropped",
        message: "Dropped an unsafe Quire link mark while retaining its text.",
        schemaField: "link.href",
        sourceField: "marks.link.attrs.href",
        severity: "error",
        disposition: "unsupported"
      });
      return [];
    }
  },
  capabilities: {
    fields: ["href", "litAstMarkAttrs"]
  }
});

/**
 * Reads retained source hyperlink attributes.
 *
 * @param value - Candidate attribute record.
 * @returns String-valued attributes, or null when none were retained.
 */
function readSourceAttributes(value: unknown): Record<string, string> | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  return entries.length === 0 ? null : Object.fromEntries(entries);
}

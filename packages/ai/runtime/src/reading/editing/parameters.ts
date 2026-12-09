import { Type, type Static } from "typebox";
import type { QuireAiPageTextCommandName } from "./types";

const physicalPage = Type.Integer({ minimum: 1, description: "One-based physical page number." });

export const pageReadParameters = Type.Object({
  page: Type.Optional(physicalPage),
  offset: Type.Optional(Type.Integer({ minimum: 0, description: "Continuation offset returned by document_read for this page." }))
}, { additionalProperties: false });

const quotation = {
  page: physicalPage,
  find: Type.String({ minLength: 1, maxLength: 256, description: "A short verbatim original phrase from document_read on this physical page." }),
  occurrence: Type.Optional(Type.Integer({ minimum: 1, description: "One-based occurrence on the page. Required when the phrase repeats." }))
};

/** Model-facing contract for each operation with an admitted native command. */
export const pageTextOperations = {
  replace_text: {
    description: "Replace one exact occurrence in the native page text, retaining its existing formatting. An empty replacement removes it.",
    schema: Type.Object({ op: Type.Literal("replace_text"), ...quotation,
      replace: Type.String({ maxLength: 8_000, description: "Exact replacement text. An empty value removes the matched text." })
    }, { additionalProperties: false })
  },
  insert_text_after: {
    description: "Insert text directly after an exact quotation, preserving the quotation and any following text. The location must support paragraph reflow or have space for the inserted text on the original line.",
    schema: Type.Object({ op: Type.Literal("insert_text_after"), ...quotation,
      text: Type.String({ minLength: 1, maxLength: 8_000, description: "Text to insert, including any separating space or line break." })
    }, { additionalProperties: false })
  }
};

/** @param names Described commands present in this revision. @returns The exact shape each offered operation accepts. */
export function pageEditParameters(names: readonly QuireAiPageTextCommandName[]) {
  // The runtime admits a subset of the known operation schemas. TypeBox infers static unions from tuples.
  const operation = Type.Unsafe<Static<(typeof pageTextOperations)[QuireAiPageTextCommandName]["schema"]>>(
    Type.Union(names.map(name => pageTextOperations[name].schema))
  );
  return Type.Object({ operations: Type.Array(operation, { minItems: 1, maxItems: 1 }) }, { additionalProperties: false });
}

export const pageHelpParameters = Type.Object({
  names: Type.Array(Type.String({ minLength: 1 }), { minItems: 1, maxItems: 20, description: "Operation names listed by document_edit." })
}, { additionalProperties: false });

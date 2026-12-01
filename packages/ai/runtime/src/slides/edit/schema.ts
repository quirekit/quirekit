import { Type, type TSchema } from "typebox";
import { Check } from "typebox/value";
import type { QuireAiSlidesCommandInfo } from "@quirekit/ai-contract";

const blockId = Type.String({ pattern: "^b[0-9]+$", description: "Shape id from the deck view, such as b3." });
const slideId = Type.String({ pattern: "^s[0-9]+$", description: "Slide id from the deck view, such as s2." });
/** Pattern of a shape or group id: a shape (b3), a unit of items (u1) or one item (u1.2). */
const groupPattern = "^(b[0-9]+|u[0-9]+(\\.[0-9]+)?)$";

/** Operations one `document_edit` call may carry. */
export const quireAiSlidesEditOperationLimit = 200;

/** @returns One object schema per core operation. */
function coreOperations() {
  return [
    Type.Object({
      op: Type.Literal("replace"), block: blockId,
      text: Type.String({ description: "New text of the whole shape; each line is one paragraph. The first run's formatting is kept." })
    }, { additionalProperties: false }),
    Type.Object({
      op: Type.Literal("replace_text"), block: blockId,
      find: Type.String({ minLength: 1, description: "Exact text inside the shape, copied from the view." }),
      replace: Type.String({ description: "Replacement text; the surrounding formatting is kept." }),
      occurrence: Type.Optional(Type.Integer({ minimum: 1, description: "Which occurrence of `find`; default 1." }))
    }, { additionalProperties: false }),
    Type.Object({
      op: Type.Literal("replace_all"),
      find: Type.String({ minLength: 1, description: "Exact text to replace in every text shape of the deck." }),
      replace: Type.String({ description: "Replacement text." })
    }, { additionalProperties: false }),
    Type.Object({
      op: Type.Literal("move"), slide: slideId,
      to: Type.Integer({ minimum: 1, description: "New position of the slide, counted from 1." })
    }, { additionalProperties: false }),
    Type.Object({
      op: Type.Literal("delete"),
      blocks: Type.Array(Type.String({ pattern: "^([sb][0-9]+|u[0-9]+(\\.[0-9]+)?)$" }), { minItems: 1, maxItems: 200, description: "Slides (s…), shapes (b…), repeated items (u…) or one of them (u….n) to remove." })
    }, { additionalProperties: false })
  ] as const;
}

/**
 * @param info - Command description.
 * @returns Target fields of its operation.
 */
function commandTarget(info: QuireAiSlidesCommandInfo): Record<string, TSchema> {
  const kinds = info.kinds === undefined ? "" : ` (${info.kinds.join(", ")})`;
  switch (info.target ?? "document") {
    case "text": return {
      block: Type.String({ pattern: "^b[0-9]+$", description: `Id of the shape holding the text${kinds}.` }),
      text: Type.Optional(Type.String({ minLength: 1, description: "Exact text inside the shape; omit for all of it." }))
    };
    case "shape": return info.group
      ? { block: Type.String({ pattern: groupPattern, description: `Id of the target shape${kinds}, or of a unit (u1) or item (u1.2) to act on together.` }) }
      : { block: Type.String({ pattern: "^b[0-9]+$", description: `Id of the target shape${kinds}.` }) };
    case "slide": return { slide: Type.Optional(Type.String({ pattern: "^s[0-9]+$", description: "Target slide. Leave it out only when the command adds a slide, which then goes at the end, or acts on every slide." })) };
    default: return { slide: Type.Optional(Type.String({ pattern: "^s[0-9]+$", description: "Slide the command works after, when it adds slides; default the end." })) };
  }
}

/**
 * Builds the strict union every operation is checked against.
 * @param commands - Described commands by name.
 * @returns Union with one branch per operation kind.
 */
export function createQuireAiSlidesEditOperation(commands: ReadonlyMap<string, QuireAiSlidesCommandInfo>) {
  return Type.Union([
    ...coreOperations(),
    ...[...commands].map(([name, info]) => Type.Object({
      op: Type.Literal(name),
      ...commandTarget(info),
      // Parameters that may all be left out may be omitted as a whole.
      params: info.params === undefined || Check(info.params as TSchema, {})
        ? Type.Optional((info.params ?? Type.Object({})) as TSchema) : info.params as TSchema
    }, { additionalProperties: false, description: info.description }))
  ]);
}

/**
 * Builds the advertised parameters: core operations in full, commands as an open branch named in
 * the description. Each operation is checked strictly when planned, so a malformed one fails alone.
 * @param commands - Described commands by name.
 * @returns Parameter schema.
 */
export function createQuireAiSlidesEditParameters(commands: ReadonlyMap<string, QuireAiSlidesCommandInfo>) {
  const names = [...commands.keys()];
  const operation = Type.Union([
    ...coreOperations(),
    ...(names.length === 0 ? [] : [Type.Object({
      op: Type.Union(names.map(name => Type.Literal(name)), { description: "Command as listed under Commands." }),
      slide: Type.Optional(slideId),
      block: Type.Optional(Type.String({ pattern: groupPattern, description: "Shape id; a unit or item id for commands that act on groups." })),
      text: Type.Optional(Type.String({ minLength: 1 })),
      params: Type.Optional(Type.Object({}, { additionalProperties: true, description: "Parameters as listed under Commands." }))
    }, { additionalProperties: false })]),
    Type.Object({ op: Type.String() }, { additionalProperties: true, description: "Fallback so a malformed operation is reported alone; write operations in the forms above." })
  ]);
  return Type.Object({ operations: Type.Array(operation, { minItems: 1 }) }, { additionalProperties: false });
}

/** Parameter schema type of the slides editing tool. */
export type QuireAiSlidesEditParameters = ReturnType<typeof createQuireAiSlidesEditParameters>;

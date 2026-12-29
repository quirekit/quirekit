import type { Schema } from "@quirekit/pm";
import type { FormattingOptions, QuireFormattingProvider } from "../types";
import { applyCharacterFormatting } from "./apply";
import {
  captureCharacterFormatting,
  createEmptyCharacterSnapshot,
  readSourceMarks
} from "./snapshot";
import type { CharacterFormattingSnapshot } from "./types";

/**
 * Creates the schema-generic direct-character formatting provider.
 *
 * @param options - Semantic marks and textStyle fields that formatting tools preserve.
 * @returns Character provider sharing one root transaction with domain providers.
 */
export function createCharacterFormattingProvider(
  options: FormattingOptions
): QuireFormattingProvider {
  const bySchema = new WeakMap<Schema, ReadonlySet<string>>();
  const preserved = (schema: Schema): ReadonlySet<string> => {
    let marks = bySchema.get(schema);
    if (marks === undefined) {
      marks = readPreservedMarks(schema, options.preservedMarks);
      bySchema.set(schema, marks);
    }
    return marks;
  };
  const preservedTextStyleAttributes = new Set(
    options.preservedTextStyleAttributes
  );

  return {
    id: "quirekit.character-formatting",
    order: 100,
    capture: context => captureCharacterFormatting(
      context,
      readSourceMarks(
        context.state.doc,
        context.selection.from,
        context.selection.empty,
        context.selection.$from.marks()
      ),
      preserved(context.state.schema),
      preservedTextStyleAttributes
    ),
    apply: (context, value) => applyCharacterFormatting(
      context,
      value as CharacterFormattingSnapshot,
      preserved(context.state.schema),
      preservedTextStyleAttributes
    ),
    clear: context => applyCharacterFormatting(
      context,
      createEmptyCharacterSnapshot(context.state.schema.marks, preserved(context.state.schema)),
      preserved(context.state.schema),
      preservedTextStyleAttributes
    )
  };
}

/** Schema mark group whose marks annotate text rather than format it, such as tracked changes. */
const ANNOTATION_MARK_GROUP = "annotation";

/**
 * Lists the marks formatting tools leave alone: the configured names and every mark in the annotation group.
 *
 * @param schema - Editor schema.
 * @param configured - Mark names from the formatting options.
 * @returns Names of the preserved marks.
 */
function readPreservedMarks(schema: Schema, configured: readonly string[]): ReadonlySet<string> {
  const marks = new Set(configured);
  for (const [name, type] of Object.entries(schema.marks)) {
    if (type.spec.group?.split(" ").includes(ANNOTATION_MARK_GROUP)) marks.add(name);
  }
  return marks;
}

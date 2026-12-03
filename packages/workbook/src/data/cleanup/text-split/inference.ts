import { WorkbookError } from "../../../model/error";
import { splitWorkbookFields } from "./fields";

const delimiterFamilies = [["\t"], [",", "，"], [";", "；"], ["|", "｜"], ["\r\n", "\n"]] as const;
const sampleLimit = 64;
const commaNumber = /^[+-]?(?:\d+[,，]\d+(?:[eE][+-]?\d+)?|\d{1,3}(?:[,，]\d{3})+(?:\.\d+)?)$/u;

/** @param value - Candidate record. @param parse - Quote-aware parser for one delimiter family.
 * @returns A valid record or no fields if its syntax cannot support the candidate. */
function readCandidate(value: string, parse: ReturnType<typeof splitWorkbookFields>): readonly (string | null)[] {
  try {
    const fields = parse(value);
    return fields.some(field => field?.trim()) ? fields : [];
  } catch (cause) {
    if (!(cause instanceof WorkbookError)) throw cause;
    return [];
  }
}

/** @param rows - Literal source cells in selection order.
 * @returns A consistent delimiter rule and a parser that leaves mismatching rows in place. */
export function inferWorkbookSplit(rows: Iterable<{ readonly value: string }>) {
  const sample: string[] = [];
  for (const { value } of rows) {
    if (value.trim()) sample.push(value);
    if (sample.length === sampleLimit) break;
  }

  // Families share one parser for quoted fields. A single numeric spelling with a comma
  // contributes no evidence, so a column of grouped numbers cannot imply a comma split.
  const candidates = delimiterFamilies.flatMap(delimiters => {
    const parse = splitWorkbookFields({ type: "delimited", delimiters });
    const widths = new Map<number, number>();
    for (const value of sample) {
      if (delimiters[0] === "," && commaNumber.test(value.trim())) continue;
      const width = readCandidate(value, parse).length;
      if (width > 1) widths.set(width, (widths.get(width) ?? 0) + 1);
    }
    return [...widths].map(([width, votes]) => ({ delimiters, parse, width, votes }));
  }).sort((a, b) => b.votes - a.votes);
  const [best, runnerUp] = candidates;
  if (!best || best.votes < Math.ceil(sample.length * 2 / 3) || best.votes === runnerUp?.votes) {
    throw new WorkbookError("invalid-input", "Choose a delimiter. The text does not have one consistent separator.");
  }

  return {
    delimiters: best.delimiters,
    /** @param value - Source record. @returns Its fields when they match the inferred width. */
    split(value: string): readonly (string | null)[] {
      const fields = readCandidate(value, best.parse);
      return fields.length === best.width ? fields : [];
    }
  };
}

import type { QuireMediaEditableSource } from "../types";

/** Largest editable source a rendering carries, in characters of its JSON. */
export const quireMediaEditableSourceMaxLength = 16 * 1024 * 1024;

/** @param value - Candidate. @returns Whether it is a plain object. */
const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Checks the envelope of an editable source; the owning editor validates `data` when it opens.
 * @param value - Candidate editable source.
 * @returns Whether it has a canonical format id, a positive version and object data.
 */
export function isQuireMediaEditableSource(value: unknown): value is QuireMediaEditableSource {
  return isRecord(value)
    && Object.keys(value).every(key => key === "format" || key === "version" || key === "data")
    && typeof value.format === "string"
    && /^[a-z][a-z0-9-]*(?:\.[a-z0-9-]+)*$/u.test(value.format)
    && value.format.length <= 128
    && Number.isInteger(value.version)
    && (value.version as number) >= 1
    && (value.version as number) <= 65535
    && isRecord(value.data);
}

import type { WorkbookCitizenIdentity, WorkbookCivilDate } from "./types";

const identityWeights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2] as const;
const identityChecks = "10X98765432";

/** @param year - Calendar year. @param month - Month from one. @param day - Day of the month.
 * @returns The validated date when its Gregorian day exists. */
function civilDate(year: number, month: number, day: number): WorkbookCivilDate | undefined {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (year > 0 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
    return { year, month, day };
  }
}

/** @param text - Reference date in YYYY-MM-DD form. @returns The Gregorian date when valid. */
export function parseWorkbookCivilDate(text: string): WorkbookCivilDate | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(text)) return;
  return civilDate(Number(text.slice(0, 4)), Number(text.slice(5, 7)), Number(text.slice(8, 10)));
}

/** @param value - Source cell value. @returns Fields only when the date and GB 11643 check character are valid. */
export function parseWorkbookCitizenIdentity(value: unknown): WorkbookCitizenIdentity | undefined {
  if (typeof value !== "string" || value.length !== 18 || !/^[1-9]\d{16}[\dX]$/iu.test(value)) return;
  const birth = civilDate(Number(value.slice(6, 10)), Number(value.slice(10, 12)), Number(value.slice(12, 14)));
  if (!birth) return;
  const weighted = identityWeights.reduce((total, weight, index) => total + weight * Number(value[index]), 0);
  if (value[17]!.toUpperCase() !== identityChecks[weighted % 11]) return;
  return { birth, division: value.slice(0, 6), sex: Number(value[16]) % 2 === 0 ? "女" : "男" };
}

const units = ["B", "KB", "MB", "GB", "TB"] as const;

/**
 * @param bytes - File size.
 * @param locale - BCP 47 locale.
 * @returns Size in the largest fitting unit.
 */
export function formatStorageSize(bytes: number, locale: string): string {
  const step = bytes < 1 ? 0 : Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const digits = step === 0 ? 0 : 1;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(bytes / 1024 ** step)} ${units[step]}`;
}

/**
 * @param time - Unix milliseconds.
 * @param locale - BCP 47 locale.
 * @returns Date and time in the user's time zone.
 */
export function formatStorageTime(time: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(time);
}

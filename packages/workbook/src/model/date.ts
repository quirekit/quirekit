const clockSecondsText = new Intl.NumberFormat("en-US", { minimumIntegerDigits: 2, maximumFractionDigits: 20, useGrouping: false });

/** @param year - Four-digit calendar year. @param month - Calendar month from one. @param day - Calendar day.
 * @param system - Workbook date epoch. @returns Native Excel day serial, or NaN for invalid/out-of-range dates. */
export function workbookDateSerial(year: number, month: number, day: number, system: "1900" | "1904"): number {
  if (system === "1900" && year === 1899 && month === 12 && day === 31) return 0;
  const first = system === "1904" ? 1904 : 1900;
  if (year < first || year > 9999) return NaN;
  if (system === "1900" && year === 1900 && month === 2 && day === 29) return 60;
  const time = new Date(Date.UTC(year, month - 1, day));
  if (time.getUTCFullYear() !== year || time.getUTCMonth() !== month - 1 || time.getUTCDate() !== day) return NaN;
  const epoch = system === "1904" ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 31);
  const serial = (time.valueOf() - epoch) / 86_400_000;
  return serial + (system === "1900" && serial >= 60 ? 1 : 0);
}

/** @param serial - Date produced by a workbook's numeric date system. @param system - Excel epoch.
 * @returns Calendar label for a native day serial, or an empty string when outside the calendar range. */
export function formatWorkbookDate(serial: number, system: "1900" | "1904"): string {
  if (system === "1900" && serial === 60) return "1900-02-29";
  const epoch = system === "1904" ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 31);
  const days = serial - (system === "1900" && serial > 60 ? 1 : 0);
  const time = new Date(epoch + days * 86_400_000);
  return Number.isFinite(time.valueOf()) ? time.toISOString().slice(0, 10) : "";
}

/** @param serial - A native date-time value. @returns Seconds within its local day, preserving fractional seconds. */
export function workbookDateTimeSeconds(serial: number): number {
  const day = Math.floor(serial);
  const seconds = (serial - day) * 86_400;
  const integral = Math.round(seconds);
  if (integral >= 86_400) return seconds;
  const exact = day + integral / 86_400;
  // Producers write either the original double or its 15-digit worksheet spelling.
  return serial === exact || serial === Number(exact.toPrecision(15)) ? integral : seconds;
}

/** @param serial - Workbook time or date-time serial. @returns Local time in HH:mm:ss with optional fractional seconds. */
export function formatWorkbookClockTime(serial: number): string {
  const seconds = workbookDateTimeSeconds(serial);
  const hours = Math.floor(seconds / 3600), minutes = Math.floor((seconds - hours * 3600) / 60);
  return String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0")
    + ":" + clockSecondsText.format(seconds - (hours * 3600 + minutes * 60));
}

/** Strict four-digit calendar-date pattern used by the 2016 document metadata. */
const ofdDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/u;
const schemaDatePattern = /^-?(\d{4}|[1-9]\d{4,})-(\d\d)-(\d\d)(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))?$/u;

/** XML Schema permits hour 24 only for midnight, and offsets through ±14:00. */
const attachmentTimePattern =
  /^T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?|24:00:00(?:\.0+)?)(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))?$/u;

/**
 * Tests whether a value is a valid OFD calendar date.
 *
 * @param value - Candidate `YYYY-MM-DD` value.
 * @returns Whether the value is a valid non-zero calendar date.
 */
export function isValidOFDDate(value: string): boolean {
  const match = value.match(ofdDatePattern);
  if (!match) {
    return false;
  }
  return isValidCalendarDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

/**
 * Validates an xs:date including the optional time zone without converting local midnight to UTC.
 * @param value - Whitespace-normalized XML value.
 * @returns Whether this is a real Gregorian date in the XML Schema 1.0 value space.
 */
export function isValidSchemaDate(value: string): boolean {
  const match = schemaDatePattern.exec(value);
  if (!match || match[1] === "0000") return false;
  // The calendar repeats every 400 years. Only the last four digits affect the leap day,
  // even for a year outside the exact range of a JavaScript number.
  return isValidCalendarDate(Number(match[1]!.slice(-4)) || 400, Number(match[2]), Number(match[3]));
}

/**
 * Tests whether a value is a valid attachment date or date-time.
 *
 * @param value - Candidate ISO-8601 date or date-time value.
 * @returns Whether the calendar date and any supplied time are valid.
 */
export function isValidOFDAttachmentDate(value: string): boolean {
  return isValidOFDDate(value.slice(0, 10)) &&
    (value.length === 10 || attachmentTimePattern.test(value.slice(10)));
}

/**
 * Writes the attachment's xs:dateTime without losing its authored offset,
 * fractional seconds or distinction between local and zoned times.
 *
 * @param value - Previously validated attachment date or date-time.
 * @returns The original date-time, expanding a bare date to local midnight.
 */
export function normalizeOFDAttachmentDate(value: string): string {
  return isValidOFDDate(value) ? `${value}T00:00:00` : value;
}

/**
 * Tests one parsed calendar date without relying on host date parsing.
 *
 * @param year - Four-digit calendar year.
 * @param month - One-based calendar month.
 * @param day - One-based calendar day.
 * @returns Whether the values name a real non-zero Gregorian calendar date.
 */
function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1]!;
}

/**
 * Tests whether one Gregorian calendar year contains 29 February.
 *
 * @param year - Positive Gregorian calendar year.
 * @returns Whether February has 29 days in this year.
 */
function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

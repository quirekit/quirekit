const dayMillis = 86_400_000;
const epoch = Date.UTC(1899, 11, 31);

/** @param year - Calendar year.
 * @param month - Zero-based month, possibly outside the current year.
 * @returns Number of days, including the fictitious leap day in Excel. */
function last(year: number, month: number): number {
  if (12 * year + month === 12 * 1900 + 1) return 29;
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/** @param serial - Day on the common Excel 1900 timeline.
 * @returns Calendar components in UTC, independent of the local time zone. */
function parts(serial: number) {
  if (serial === 60) return { year: 1900, month: 1, day: 29 };
  if (serial === 0) return { year: 1900, month: 0, day: 0 };
  const date = new Date(epoch + (serial > 60 ? serial - 1 : serial) * dayMillis);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate() };
}

/** @param year - Year of the anchor.
 * @param month - Month relative to January of the anchor year.
 * @param day - Day of the month.
 * @returns Serial, with the 1900 leap day inserted at the month boundary. */
function serial(year: number, month: number, day: number): number {
  const start = (Date.UTC(year, month, 1) - epoch) / dayMillis;
  return start + Number(start >= 60) + day - 1;
}

/** @param start - Start day on the 1900 timeline.
 * @param end - End day on that timeline.
 * @param basis - Day-count convention.
 * @param leg - The coupon and discount legs apply different rules at month ends.
 * @returns Number of days for the selected calculation. */
export function days(start: number, end: number, basis: number, leg: "ordinary" | "coupon" | "discount" = "ordinary"): number {
  if (start === end) return 0;
  if (basis !== 0 && basis !== 4) return end - start;
  const a = parts(start);
  const b = parts(end);
  const startFeb = a.month === 1 && a.day === last(a.year, 1);
  const endFeb = b.month === 1 && b.day === last(b.year, 1);
  const first = basis === 0 && startFeb ? 30 : Math.min(a.day, 30);
  let final = b.day;
  if (basis === 4) final = Math.min(final, 30);
  else if (leg === "coupon") final = endFeb ? 30 : Math.min(final, 30);
  else if (startFeb && endFeb || final === 31 && (leg === "discount" ? a.day >= 30 : first === 30)) final = 30;
  return 360 * (b.year - a.year) + 30 * (b.month - a.month) + final - first;
}

/** @param start - Earlier serial.
 * @param end - Later serial.
 * @param basis - Day-count convention.
 * @returns Year fraction after the serial system has been normalized. */
export function yearFraction(start: number, end: number, basis: number): number {
  if (basis === 0 || basis === 4) return days(start, end, basis, "discount") / 360;
  if (basis === 2 || basis === 3) return (end - start) / (basis === 2 ? 360 : 365);
  if (basis !== 1) return NaN;
  const a = parts(start);
  const b = parts(end);
  let length: number;
  if (a.year === b.year || b.year === a.year + 1 && (b.month < a.month || b.month === a.month && b.day <= a.day)) {
    const leap = last(a.year, 1) === 29 && (a.year === b.year || a.month <= 1)
      || last(b.year, 1) === 29 && (b.month > 1 || b.month === 1 && b.day === 29);
    length = leap ? 366 : 365;
  } else length = (serial(b.year + 1, 0, 1) - serial(a.year, 0, 1)) / (b.year - a.year + 1);
  return (end - start) / length;
}

/** @param anchor - Maturity for regular/odd first coupons, last paid date for odd last coupons.
 * @param frequency - Payments per year.
 * @param basis - Day-count convention.
 * @param forward - Odd last coupons clip each successive boundary to the previous payment day.
 * @returns A bounded lookup for the interval containing a given day. */
export function schedule(anchor: number, frequency: number, basis: number, forward: boolean) {
  const a = parts(anchor);
  const step = 12 / frequency;
  /** @param index - Whole coupon periods relative to the anchor.
   * @returns A serial adjusted for short months. */
  function boundary(index: number): number {
    const target = a.month + index * step;
    let day = a.day;
    if (forward) {
      // Two years visit every reachable month and at least one non-leap February.
      for (let n = 1; n <= Math.min(index, 2 * frequency); n++) day = Math.min(day, last(a.year, a.month + n * step));
    } else {
      const end = last(a.year, target);
      day = a.day === last(a.year, a.month) ? end : Math.min(day, end);
    }
    return serial(a.year, target, day);
  }
  /** @param day - Serial to locate.
   * @returns Interval, elapsed days and discount denominator. */
  return function period(day: number) {
    const b = parts(day);
    let index = Math.floor(((b.year - a.year) * 12 + b.month - a.month) / step);
    const candidate = boundary(index);
    if (candidate > day || forward && candidate === day) index--;
    const start = boundary(index);
    const end = boundary(index + 1);
    const size = forward ? days(start, end, basis, "coupon")
      : basis === 1 ? end - start : (basis === 3 ? 365 : 360) / frequency;
    return { index, start, end, size, elapsed: days(start, day, basis) };
  };
}

import { days, schedule, yearFraction } from "./calendar";

/** @param value - Present value at the given annual rate.
 * @param price - Observed clean price.
 * @param frequency - Coupon payments per year.
 * @returns Yield only if the resulting price converges. */
function solve(value: (rate: number) => number, price: number, frequency: number): number {
  let low = -frequency;
  let high = 1;
  while (value(high) > price) {
    high *= 2;
    if (high > 1e12) return NaN;
  }
  for (let i = 0; i < 90; i++) {
    const mid = (low + high) / 2;
    if (value(mid) > price) low = mid;
    else high = mid;
  }
  const answer = (low + high) / 2;
  return Math.abs(value(answer) - price) <= 1e-10 * Math.max(price, 1) ? answer : NaN;
}

/** @param name - Registered Excel function.
 * @param args - Numeric arguments in formula order.
 * @param shift - Offset to Excel's 1900 serial system.
 * @returns Price, yield or year fraction, with invalid domains mapped to NaN. */
export function financial(name: string, args: readonly number[], shift: number): number {
  /** @param index - Date argument position.
   * @returns Whole days on the common timeline, or NaN for invalid dates. */
  function date(index: number): number {
    const day = Math.trunc(args[index]!) + shift;
    return day < shift || day > 2_958_465 ? NaN : day;
  }
  const settlement = date(0);
  const maturity = date(1);
  if (!Number.isFinite(settlement + maturity)) return NaN;
  if (name === "YEARFRAC") {
    return yearFraction(Math.min(settlement, maturity), Math.max(settlement, maturity), Math.trunc(args[2] ?? 0));
  }
  const initial = name.startsWith("ODDF");
  const terminal = name.startsWith("ODDL");
  const yielding = name.endsWith("YIELD");
  const offset = initial ? 4 : terminal ? 3 : 2;
  const rate = args[offset]!;
  const quoted = args[offset + 1]!;
  const redemption = args[offset + 2]!;
  const frequency = Math.trunc(args[offset + 3]!);
  const basis = Math.trunc(args[offset + 4] ?? 0);
  if (settlement >= maturity || rate < 0 || quoted < 0 || yielding && quoted === 0 || redemption <= 0
      || ![1, 2, 4].includes(frequency) || basis < 0 || basis > 4) return NaN;
  const coupon = 100 * rate / frequency;
  const issue = initial || terminal ? date(2) : 0;
  if ((initial || terminal) && !(issue < settlement)) return NaN;
  const period = schedule(terminal ? issue : maturity, frequency, basis, terminal);
  const current = period(settlement);

  // The final irregular coupon uses simple interest. Its interest, accrual and
  // discount fractions need separate day counts at the end of a month.
  if (terminal) {
    const last = period(maturity);
    const payment = redemption + coupon * (last.index + days(last.start, maturity, basis, "coupon") / last.size);
    const accrued = coupon * (current.index + current.elapsed / current.size);
    const delay = current.index === last.index ? days(settlement, maturity, basis, "discount") / current.size
      : days(settlement, current.end, basis, "discount") / current.size + last.index - current.index - 1
        + days(last.start, maturity, basis, "discount") / last.size;
    const time = delay / frequency;
    return yielding ? (payment / (quoted + accrued) - 1) / time : payment / (1 + quoted * time) - accrued;
  }

  let regular = -current.index - 1;
  let accrued = coupon * current.elapsed / current.size;
  let delay = 1 - current.elapsed / current.size;
  let payment = coupon;
  if (initial) {
    const due = date(3);
    if (!(settlement < due && due < maturity)) return NaN;
    const first = period(issue);
    const next = period(due);
    const partial = days(issue, first.end, basis) / first.size;
    if (next.start !== due || first.end === due && partial === 1) return NaN;
    regular = -next.index;
    accrued = coupon * (first.index === current.index ? days(issue, settlement, basis) / first.size
      : partial + current.index - first.index - 1 + current.elapsed / current.size);
    payment = coupon * (partial + next.index - first.index - 1);
    delay = days(settlement, current.end, basis) / current.size + next.index - current.index - 1;
  } else if (regular === 0) {
    return yielding ? ((coupon + redemption) / (quoted + accrued) - 1) * frequency / delay
      : (coupon + redemption) / (1 + quoted * delay / frequency) - accrued;
  }

  /** @param annual - Annual yield.
   * @returns Discounted coupon stream and redemption less accrued interest. */
  function value(annual: number): number {
    const periodic = annual / frequency;
    const log = Math.log1p(periodic);
    const stream = periodic === 0 ? regular : -Math.expm1(-regular * log) / periodic;
    return (payment + coupon * stream + redemption * Math.exp(-regular * log)) * Math.exp(-delay * log) - accrued;
  }
  return yielding ? solve(value, quoted, frequency) : value(quoted);
}

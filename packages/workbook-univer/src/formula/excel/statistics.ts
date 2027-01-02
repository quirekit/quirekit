/** @param x - Positive argument.
 * @returns The log gamma function, via recurrence and the Stirling series above 12. */
function logGamma(x: number): number {
  let correction = 0;
  while (x < 12) {
    correction -= Math.log(x);
    x += 1;
  }
  const z = 1 / (x * x);
  const series = 1 / 12 + z * (-1 / 360 + z * (1 / 1260 + z * (-1 / 1680 + z * (1 / 1188 - z * 691 / 360360))));
  return correction + (x - 0.5) * Math.log(x) - x + 0.5 * Math.log(2 * Math.PI) + series / x;
}

/** @param x - Real gamma argument.
 * @returns Signed gamma, including the reflection across zero, or NaN at a pole. */
function gamma(x: number): number {
  if (Number.isInteger(x)) {
    if (x < 1 || x > 171) return NaN;
    let value = 1;
    for (let n = 2; n < x; n++) value *= n;
    return value;
  }
  // At half-integers, the short recurrence from Γ(1/2) avoids the
  // rounding of a logarithm followed by exponentiation.
  if (Math.abs(x) < 32 && Math.abs(x % 1) === 0.5) {
    let result = Math.sqrt(Math.PI);
    for (let n = 0.5; n < x; n++) result *= n;
    for (let n = -0.5; n >= x; n--) result /= n;
    return result;
  }
  if (x >= 0.5) return Math.exp(logGamma(x));
  const sine = Math.sin(Math.PI * (x % 2));
  return Math.sign(sine) * Math.exp(Math.log(Math.PI / Math.abs(sine)) - logGamma(1 - x));
}

/** @param x - Continued fraction denominator.
 * @returns A divisor bounded away from underflow. */
function safe(x: number): number {
  return Math.abs(x) < 1e-280 ? x < 0 ? -1e-280 : 1e-280 : x;
}

/** @param x - Argument on the convergent side of the incomplete beta function.
 * @param a - First shape parameter.
 * @param b - Second shape parameter.
 * @returns Continued fraction without the common density term. */
function fraction(x: number, a: number, b: number): number {
  let c = 1;
  let d = 1 / safe(1 - (a + b) * x / (a + 1));
  let result = d;
  for (let i = 1; i <= 512; i++) {
    const s = a + 2 * i;
    let ratio = 1;
    for (const term of [i * (b - i) * x / ((s - 1) * s), -(a + i) * (a + b + i) * x / (s * (s + 1))]) {
      c = safe(1 + term / c);
      d = 1 / safe(1 + term * d);
      ratio *= c * d;
    }
    result *= ratio;
    if (Math.abs(ratio - 1) < 8 * Number.EPSILON) return result;
  }
  return NaN;
}

/** @param t - Student t statistic.
 * @param df - Positive integral degrees of freedom.
 * @returns Two-sided probability without subtracting a small tail from one. */
function tails(t: number, df: number): number {
  if (t === 0) return 1;
  const z = t * t / df;
  if (!Number.isFinite(z)) return 0;
  const a = df / 2;
  const x = 1 / (1 + z);
  let density: number;
  if (df <= 64) {
    // For small integer degrees of freedom, step 1/B(df/2, 1/2) by
    // two degrees at a time. The density gains one factor of x per step.
    const odd = df % 2 === 1;
    density = (odd ? Math.sqrt(x) / Math.PI : x / 2) * Math.sqrt(z * x);
    for (let n = odd ? 1 : 2; n < df; n += 2) density *= x * (n + 1) / n;
  } else {
    const log = logGamma(a + 0.5) - logGamma(a) - 0.5 * Math.log(Math.PI);
    density = Math.exp(log - a * Math.log1p(z) + 0.5 * (Math.log(z) - Math.log1p(z)));
  }
  const p = x < (a + 1) / (a + 2.5)
    ? density * fraction(x, a, 0.5) / a
    : 1 - 2 * density * fraction(z * x, 0.5, a);
  return Math.max(0, Math.min(1, p));
}

/** @param p - Two-sided probability.
 * @param df - Degrees of freedom.
 * @returns Positive quantile, using a bracket that also accommodates heavy tails. */
function critical(p: number, df: number): number {
  if (!(p > 0 && p <= 1)) return NaN;
  if (p === 1) return 0;
  let lo = 0;
  let hi = 1;
  while (tails(hi, df) > p) {
    hi *= 2;
    if (hi > 1e150) return NaN;
  }
  for (let i = 0; i < 60; i++) {
    const mid = (hi + lo) / 2;
    const probability = tails(mid, df);
    if (!Number.isFinite(probability)) return NaN;
    if (probability > p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** @param name - Excel function name.
 * @param args - Numeric arguments after coercion.
 * @returns Statistic or a nonfinite number for invalid domains. */
export function statistic(name: string, args: readonly number[]): number {
  const [x, y, third] = args as [number, number, number];
  if (name === "GAMMA") return gamma(x);
  if (name === "CONFIDENCE.T") {
    const n = Math.trunc(third);
    if (x <= 0 || x >= 1 || y <= 0 || n < 2) return NaN;
    return critical(x, n - 1) * y / Math.sqrt(n);
  }
  const df = Math.trunc(y);
  if (df < 1) return NaN;
  switch (name) {
    case "TINV": case "T.INV.2T": return critical(x, df);
    case "T.INV": return Math.sign(x - 0.5) * critical(2 * Math.min(x, 1 - x), df);
    case "TDIST": {
      const count = Math.trunc(third);
      return x >= 0 && (count === 1 || count === 2) ? tails(x, df) * count / 2 : NaN;
    }
    case "T.DIST.2T": return x < 0 ? NaN : tails(x, df);
    case "T.DIST.RT": return x < 0 ? 1 - tails(x, df) / 2 : tails(x, df) / 2;
    default: return NaN;
  }
}

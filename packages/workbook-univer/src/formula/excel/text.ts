import { ErrorType, ErrorValueObject, StringValueObject, type BaseValueObject } from "@univerjs/engine-formula";

/** @param value - Numeric worksheet value.
 * @param general - Whether General text may switch to scientific notation.
 * @returns Fifteen significant digits with Excel's fixed/exponent thresholds. */
function decimal(value: number, general: boolean): string {
  if (!value) return "0";
  const [raw, exp] = Math.abs(value).toExponential(14).split("e");
  const power = Number(exp);
  const mantissa = raw!.replace(/0+$/u, "").replace(/\.$/u, "");
  const digits = mantissa.replace(".", "");
  const sign = value < 0 ? "-" : "";
  const point = power + 1;
  if (general && (point > 20 || digits.length - point > 18)) {
    return sign + mantissa + "E" + (power < 0 ? "-" : "+") + String(Math.abs(power)).padStart(2, "0");
  }
  if (point <= 0) return sign + "0." + "0".repeat(-point) + digits;
  if (point >= digits.length) return sign + digits.padEnd(point, "0");
  return sign + digits.slice(0, point) + "." + digits.slice(point);
}

/** @param input - Scalar whose type must be preserved until serialization.
 * @param format - Zero for concise text, one for strict text.
 * @returns A typed string even for numbers, booleans and worksheet errors. */
export function valueText(input: BaseValueObject, format: number): BaseValueObject {
  if (format !== 0 && format !== 1) return ErrorValueObject.create(ErrorType.VALUE);
  const raw = input.getValue();
  let text = input.isNull() ? "" : String(raw);
  if (input.isNumber()) text = decimal(Number(raw), true);
  else if (input.isBoolean()) text = raw ? "TRUE" : "FALSE";
  else if (format && input.isString()) text = '"' + text.replaceAll('"', '""') + '"';
  return text.length > 32767 ? ErrorValueObject.create(ErrorType.VALUE) : StringValueObject.create(text);
}

/** @param amount - Amount before rounding.
 * @param places - Decimal places, negative for rounding to the left of the decimal point.
 * @returns Currency text in the shared Chinese (China) calculation profile. */
export function currency(amount: number, places = 2): BaseValueObject {
  const digits = Math.trunc(places);
  if (digits > 127) return ErrorValueObject.create(ErrorType.VALUE);
  const scale = 10 ** Math.abs(digits);
  const magnitude = Math.abs(amount);
  const scaled = digits < 0 ? magnitude / scale : magnitude * scale;
  // Shift decimal ties past one binary rounding error, without nudging exact integers.
  const integer = Math.floor(scaled);
  const units = integer + Number(scaled - integer >= 0.5 - Number.EPSILON * scaled && scaled !== integer);
  const rounded = digits < -308 ? 0 : scaled >= 2 ** 52 ? magnitude : digits < 0 ? units * scale : units / scale;
  if (!Number.isFinite(rounded)) return ErrorValueObject.create(ErrorType.NUM);
  const [whole, fraction = ""] = decimal(rounded, false).split(".");
  const grouped = whole!.replace(/\B(?=(\d{3})+(?!\d))/gu, ",");
  const cents = digits > 0 ? "." + fraction.slice(0, digits).padEnd(digits, "0") : "";
  const text = "¥" + grouped + cents;
  return StringValueObject.create(amount < 0 && (digits >= 0 || rounded !== 0) ? "(" + text + ")" : text);
}

/** @param input - Complex number in Excel rectangular form.
 * @returns Hyperbolic secant, preserving i/j and formatting each component once. */
export function imsech(input: BaseValueObject): BaseValueObject {
  if (input.isBoolean()) return ErrorValueObject.create(ErrorType.VALUE);
  const source = input.isNull() ? "0" : String(input.getValue()).replaceAll(" ", "");
  const suffix = /[ij]$/u.exec(source)?.[0];
  const body = suffix ? source.slice(0, -1) : source;
  // A sign after an exponent belongs to its coefficient, not the imaginary unit.
  const separator = suffix ? body.search(/(?<=[\d.])[+-]/u) : -1;
  const real = suffix ? separator < 0 ? "0" : body.slice(0, separator) : body;
  const imaginary = suffix ? body.slice(Math.max(0, separator)) : "0";
  const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/u;
  const unit = /^[+-]?$/u.test(imaginary);
  if (!number.test(real) || !unit && !number.test(imaginary)) return ErrorValueObject.create(ErrorType.NUM);
  const x = Number(real);
  const y = Number(unit ? imaginary + "1" : imaginary);
  // |cosh(x+iy)|² = sinh²(x) + cos²(y). Scale both components before
  // squaring if an otherwise representable reciprocal could underflow.
  const e = Math.abs(x) > 350 ? Math.exp(-Math.abs(x)) : undefined;
  const ch = e === undefined ? Math.cosh(x) : 1 + e * e;
  const sh = e === undefined ? Math.sinh(x) : Math.sign(x) * (1 - e * e);
  const scale = e === undefined ? 1 : 2 * e;
  const cos = Math.cos(y);
  // Near ±π, reduce to ±π/4 before taking the sine. The low part of π
  // preserves the remainder across engines with different argument reduction.
  const angle = Math.abs(y);
  const sin = Math.abs(angle - Math.PI) <= Math.PI / 4
    ? Math.sign(y) * Math.sin((Math.PI - angle) + 1.2246467991473532e-16) : Math.sin(y);
  const divisor = sh * sh + (cos * scale) ** 2;
  const re = y === 0 ? scale / ch : ch * cos * scale / divisor;
  // Cancel the dominant sinh term. expm1 keeps the difference accurate near zero.
  let im = -sh * sin * scale / divisor;
  if (Math.abs(sh) > Math.abs(cos * scale)) {
    const h = e === undefined ? -Math.sign(x) * Math.expm1(-2 * Math.abs(x)) / (2 * Math.exp(-Math.abs(x))) : sh;
    im = -sin * scale / (1 + (cos * scale / h) ** 2) / h;
  }
  if (!Number.isFinite(re) || !Number.isFinite(im)) return ErrorValueObject.create(ErrorType.NUM);
  let text = re ? decimal(re, true) : "";
  if (im) {
    if (im < 0) text += "-";
    else if (re) text += "+";
    const coefficient = decimal(Math.abs(im), true);
    text += (coefficient === "1" ? "" : coefficient) + suffix;
  }
  return StringValueObject.create(text || "0");
}

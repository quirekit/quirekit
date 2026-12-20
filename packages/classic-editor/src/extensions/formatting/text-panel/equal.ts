/**
 * Compares two mark attribute values by content, whatever the key order of object values.
 *
 * @param left - First scalar, array or record.
 * @param right - Second scalar, array or record.
 * @returns Whether both hold the same value.
 */
export function equalAttributeValue(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null) return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const source = left as Readonly<Record<string, unknown>>, target = right as Readonly<Record<string, unknown>>;
  const keys = Object.keys(source);
  return keys.length === Object.keys(target).length
    && keys.every(key => Object.hasOwn(target, key) && equalAttributeValue(source[key], target[key]));
}

/** @param name - Source coordinate. @returns Zero-based source cell, or null for a bookmark. */
export function readFormulaCellAddress(name: string): readonly [row: number, column: number] | null {
  const rn = /^R([1-9][0-9]*)C([1-9][0-9]*)$/iu.exec(name);
  if (rn) return [Number(rn[1]) - 1, Number(rn[2]) - 1];
  const a1 = /^([A-Z]{1,3})([1-9][0-9]*)$/iu.exec(name);
  if (!a1) return null;
  let column = 0;
  for (const letter of a1[1]!.toUpperCase()) column = column * 26 + letter.charCodeAt(0) - 64;
  return [Number(a1[2]) - 1, column - 1];
}

/** @param from - First endpoint. @param to - Last endpoint. @returns Whether both endpoints share an admitted address space. */
export function isFormulaRange(from: string, to: string): boolean {
  return (readFormulaCellAddress(from) !== null && readFormulaCellAddress(to) !== null)
    || (/^[A-Z]{1,3}$/iu.test(from) && /^[A-Z]{1,3}$/iu.test(to))
    || (/^[1-9][0-9]*$/u.test(from) && /^[1-9][0-9]*$/u.test(to));
}

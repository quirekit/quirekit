/** Stable internal failure transported to the existing field result contract. */
export class FormulaFailure extends Error {
  /** @param diagnostic - Domain failure code without replacement text. */
  constructor(readonly diagnostic: string) { super(diagnostic); }
}

/** @param diagnostic - Stable failure. @returns Never; stops unsafe arithmetic. */
export function failFormula(diagnostic = "malformed-field-formula"): never {
  throw new FormulaFailure(diagnostic);
}

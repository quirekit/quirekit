import { expect, it } from "vitest";
import * as entry from "./index";

it("exports the formula runtime from the package root", () => {
  expect(Object.keys(entry).sort()).toEqual(["FIELD_FORMULA_FUNCTIONS", "FormulaFailure", "analyzeFieldFormulaInstruction", "applyFieldTextCase", "compileFieldDatePicture", "compileFieldNumberPicture",
    "createFieldFormulaInstruction", "editFieldFormulaInstruction", "evaluateFieldFormula", "evaluateFieldFormulaNumber", "failFormula", "fieldNumberFormatSwitch",
    "formatFieldFormula", "formatFieldInstruction", "isFieldFormulaPicture", "isFormulaRange", "parseFieldFormula", "parseFieldInstruction", "readFieldFormulaNumber",
    "readFieldNumberFormat", "readFieldSwitch", "readFormulaCellAddress", "renderFieldDatePicture", "renderFieldNumber", "renderFieldNumberPicture", "roundFieldFormula", "tokenizeFieldInstruction"]);
});

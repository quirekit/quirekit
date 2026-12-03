import { WorkbookError } from "../../model/error";
import { workbookTransactionCellLimit } from "../../model/range";

/** @returns A cumulative budget shared by all scopes in one query or replacement. */
export function createWorkbookSearchBudget() {
  let remainingCells = workbookTransactionCellLimit;
  let remainingTextWork = 16_000_000;

  /** Fails before any partial search result or replacement is published. */
  function limit(): never {
    throw new WorkbookError("resource-limit", "The search area is too large for this pattern. Choose a smaller range.");
  }

  return {
    /** Accounts for one stored position, including cells without searchable text. */
    cell(): void { if (--remainingCells < 0) limit(); },
    /** @param units - Characters examined or wildcard matching steps. */
    text(units: number): void { if ((remainingTextWork -= units) < 0) limit(); }
  };
}

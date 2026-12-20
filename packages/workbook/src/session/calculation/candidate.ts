import { WorkbookError } from "../../model/error";
import type { WorkbookAddress, WorkbookCalculation, WorkbookCalculationFactory, WorkbookCalculationSource, WorkbookSnapshot } from "../../model/types";
import type { WorkbookAppearance } from "../../presentation/types";
import type { WorkbookCalculationPreparation, WorkbookCalculationPublication } from "./types";

/** @param staged - Live or detached solver after all formula writes have settled.
 * @param publish - Synchronous final checks and canonical publication.
 * @param prepare - Asynchronous checks against the staged result.
 * @returns The accepted publication with reads from the checked solver. */
export async function publishCalculatedValues<Result>(staged: WorkbookCalculation | undefined,
  publish: WorkbookCalculationPublication<Result>, prepare?: WorkbookCalculationPreparation): Promise<Result> {
  /** @param address - Input in the current candidate. @returns Its staged result. */
  const read = (address: WorkbookAddress) => staged?.read(address) ?? { status: "unavailable" as const };
  const spills = staged?.spills?.() ?? [];
  const checked = prepare?.(read, spills, staged?.testFormulas?.bind(staged));
  if (checked) await checked;
  return publish(read, spills);
}

/** @param factory - Projection provider for a complete candidate.
 * @param next - Fully recorded inputs or one temporary input reader.
 * @param layout - Layout at this same revision.
 * @param publish - Authorized commit of canonical inputs.
 * @param prepare - Candidate validations.
 * @param install - Swap in the new solver in the same turn as the canonical publication.
 * @returns The receipt after both the canonical and derived records have advanced. */
export async function replaceWorkbookProjection<Result>(factory: WorkbookCalculationFactory, next: WorkbookSnapshot | WorkbookCalculationSource,
  layout: WorkbookAppearance | undefined, publish: WorkbookCalculationPublication<Result>, prepare: WorkbookCalculationPreparation | undefined,
  install: (projection: WorkbookCalculation) => void): Promise<Result> {
  let staged: WorkbookCalculation;
  try {
    if ("visitInputs" in next) {
      if (!factory.openFromInputs) throw new WorkbookError("calculation-unavailable", "当前计算器不支持批量调整数值。");
      staged = await factory.openFromInputs(next, layout);
    } else staged = await factory(next, layout);
  } catch (cause) {
    throw new WorkbookError("calculation-failed", "The worksheet change could not be calculated. The current workbook is still available.", { cause });
  }
  try {
    return await publishCalculatedValues(staged, (read, spills) => {
      const result = publish(read, spills);
      install(staged);
      return result;
    }, prepare);
  } catch (error) {
    try { staged.close(); } catch { /* Preserve the original publication error. */ }
    throw error;
  }
}

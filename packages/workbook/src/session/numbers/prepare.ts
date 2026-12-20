import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookRangeSize } from "../../model/range";
import type { createWorkbookStore } from "../../model/store";
import { numberBatchSize, workbookNumberEditLimit } from "./limits";
import { pasteValues } from "./paste";
import type { WorkbookNumberRequest, WorkbookNumberOptions, WorkbookNumberPatch } from "./types";

/** @param request - Detached caller input.
 * @returns Validated rectangle size, before allocating buffers or reading worksheet values. */
export function numberEditSize(request: WorkbookNumberRequest): number {
  const { target, operation, operand } = request;
  if (!target || typeof target.sheetId !== "string"
    || operation !== "paste" && (!Number.isFinite(operand) || operation !== "add" && operation !== "multiply")) {
    throw new WorkbookError("invalid-input", "请指定数值区域、运算方式和有限数值。");
  }
  validateWorkbookRange(target);
  const total = workbookRangeSize(target);
  if (total > workbookNumberEditLimit) throw new WorkbookError("resource-limit", "批量调整一次最多处理 100 万格。");
  if (operation === "paste") {
    pasteValues(operand);
    if (operand.rows !== target.endRow - target.startRow + 1 || operand.columns !== target.endColumn - target.startColumn + 1) {
      throw new WorkbookError("invalid-input", "粘贴数据与目标区域的行列数必须一致。");
    }
  }
  return total;
}

/** @param store - Published values, retained until commit.
 * @param request - Local arithmetic, approved numeric paste or an exact undo/redo patch.
 * @param recheck - Checks revision, authorization and lifetime before each batch.
 * @param progress - Observer of private work, before final authorization.
 * @returns Complete, reversible and verified values ready for calculation. */
export async function prepareNumbers(store: ReturnType<typeof createWorkbookStore>, request: WorkbookNumberRequest | WorkbookNumberPatch,
  recheck: () => void, progress?: WorkbookNumberOptions["progress"]): Promise<WorkbookNumberPatch> {
  const replay = "numericRange" in request;
  const target = replay ? request.numericRange : request.target;
  const total = workbookRangeSize(target);
  const replacements = !replay && request.operation === "paste" ? pasteValues(request.operand) : undefined;
  const before = replay ? request.before : new Float64Array(total);
  const after = replay ? request.after : new Float64Array(total);
  let changed = 0;
  const width = target.endColumn - target.startColumn + 1;
  const cell = { sheetId: target.sheetId, row: 0, column: 0 };
  for (let start = 0; start < total; start += numberBatchSize) {
    recheck();
    const end = Math.min(total, start + numberBatchSize);
    for (let i = start; i < end; i++) {
      cell.row = target.startRow + Math.floor(i / width);
      cell.column = target.startColumn + i % width;
      const input = store.get(cell);
      if (input?.kind !== "value" || typeof input.value !== "number") {
        throw new WorkbookError("invalid-input", "所选区域含空白、文本或公式。请选择连续的数值区域。");
      }
      if (replay) {
        if (before[i] !== input.value) throw new WorkbookError("stale-revision", "原数值已变化，未应用这次修改。");
        continue;
      }
      const next = request.operation === "paste" ? replacements![i]!
        : request.operation === "add" ? input.value + request.operand : input.value * request.operand;
      if (!Number.isFinite(next)) throw new WorkbookError("invalid-input", "计算结果超出数值范围，未修改任何单元格。");
      before[i] = input.value;
      after[i] = next || 0;
      if (next !== input.value) changed++;
    }
    progress?.(end, total);
    // Yield to the browser while all readers still observe the original revision.
    if (end < total || progress) await new Promise(resolve => setTimeout(resolve, 0));
  }
  recheck();
  return replay ? request : { numericRange: target, before, after, changed };
}

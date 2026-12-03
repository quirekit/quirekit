import type { RoomRuntime } from "@quirekit/collab-service";
import { WorkbookError, type WorkbookSession } from "@quirekit/workbook";
import { workbookRoomBytes } from "../log";
import type { WorkbookRoomCursor, WorkbookRoomMember, WorkbookRoomRevision, WorkbookRoomStore } from "../types";
import { describeWorkbookQuery, workbookQueryAnswerLimit, workbookQueryColumnsMatch, workbookQueryCriteriaLimit, workbookQuerySourceValid } from "./binding";
import { createWorkbookQueryPositions } from "./positions";
import type { WorkbookQueryFormatter, WorkbookQueryGrant, WorkbookQueryLayout, WorkbookQueryResult, WorkbookRoomQueries } from "./types";

const queryResultBytes = 128 * 1024;

/** @param book - Confirmed workbook. @param store - Revision history. @param room - Room namespace.
 * @param runtime - Shared lane that settles calculation before a query reads results.
 * @param format - Shared workbook display formatter. @param head - Verifies this authority's fence and reads its head.
 * @param requireReader - Resolves a currently authorized member. @returns The scoped publication and query operations. */
export function createWorkbookRoomQueries(book: WorkbookSession, store: WorkbookRoomStore, room: string,
  runtime: RoomRuntime<WorkbookRoomRevision>, format: WorkbookQueryFormatter,
  head: () => WorkbookRoomCursor, requireReader: (actor: string) => WorkbookRoomMember): WorkbookRoomQueries {
  const positions = createWorkbookQueryPositions(store, room);

  /** @param actor - Publisher identity. */
  function requirePublisher(actor: string): void {
    const owner = requireReader(actor);
    if (!owner.writable || !owner.manageQueries) throw new WorkbookError("permission-denied", "当前数据查询的发布权限已失效。");
  }

  /** @param grant - Live query grant from the host. @returns Currently valid source scope. */
  function source(grant: WorkbookQueryGrant): WorkbookQueryLayout {
    const position = head();
    requirePublisher(grant.owner);
    const layout = positions(grant, position.sequence);
    if (!layout || !workbookQuerySourceValid(book, layout.range) || !workbookQueryColumnsMatch(book, layout)) {
      throw new WorkbookError("operation-conflict", "当前查询的数据范围不可用，请联系发布者。");
    }
    return layout;
  }

  return {
    describe(actor, draft) {
      const position = head();
      requirePublisher(actor);
      if (draft?.basis?.sequence !== position.sequence || draft.basis.revision !== position.revision) {
        throw new WorkbookError("stale-revision", "工作簿已更新，请重新确认发布范围。");
      }
      return describeWorkbookQuery(book, draft, position.sequence);
    },
    form(grant) {
      const { criteria, results } = source(grant);
      return { title: grant.binding.title, criteria: criteria.map(field => field.label), results: results.map(field => field.label) };
    },
    async search(resolve, input) {
      const answers = queryAnswers(input);
      return runtime.admit(workbookRoomBytes(answers), async () => {
        // A pending workbook calculation may return placeholder values while an edit is staged.
        const grant = resolve();
        if (!grant) throw new WorkbookError("permission-denied", "当前查询授权已失效。");
        return findMatch(book, source(grant), answers, format);
      }, () => { throw new WorkbookError("command-unavailable", "查询服务正在处理其他请求，请稍后重试。"); });
    }
  };
}

/** @param book - Settled workbook at the current head. @param layout - Authorized scope. @param answers - Checked condition inputs.
 * @param format - Workbook number formatter. @returns Published display values for the single visible matching record. */
function findMatch(book: WorkbookSession, { range: { sheetId, startRow, endRow }, criteria, results }: WorkbookQueryLayout,
  answers: readonly string[], format: WorkbookQueryFormatter): WorkbookQueryResult {
  if (answers.length !== criteria.length) throw new WorkbookError("invalid-input", "请填写所有查询条件。");
  const filtered = book.filteredRows(sheetId);

  /** @param row - Candidate row. @param column - Reviewed column. @returns Current displayed scalar or empty text. */
  function valueAt(row: number, column: number): string {
    const address = { sheetId, row, column };
    const { result } = book.readCell(address);
    if (result.status !== "value" || result.value === null) return "";
    return format(result, book.readFormat(address).numberFormat, book.dateSystem);
  }

  // Match every condition in a single visible record before reading the published result values.
  let match: number | undefined;
  for (let row = startRow + 1; row <= endRow; row++) {
    if (book.isCellHidden({ sheetId, row, column: criteria[0]!.column }, filtered)
      || !criteria.every(({ column }, index) => valueAt(row, column).trim() === answers[index])) continue;
    if (match !== undefined) return { values: null };
    match = row;
  }
  const row = match;
  const values = row === undefined ? null : results.map(({ column }) => valueAt(row, column));
  if (workbookRoomBytes(values) > queryResultBytes) throw new WorkbookError("resource-limit", "查询结果超出当前服务的大小限额。");
  return { values };
}

/** @param input - Guest request payload. @returns Bounded nonempty strings detached from the request. */
function queryAnswers(input: unknown): string[] {
  if (!Array.isArray(input) || !input.length || input.length > workbookQueryCriteriaLimit
    || !input.every(value => typeof value === "string" && value.length <= workbookQueryAnswerLimit && value.trim())) {
    throw new WorkbookError("invalid-input", "请填写所有查询条件，每项最多 256 个字符。");
  }
  return input.map((value: string) => value.trim());
}

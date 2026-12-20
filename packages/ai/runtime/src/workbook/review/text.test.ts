import { expect, it } from "vitest";
import { workbookApprovalText } from "./text";

const rows = ["订单 · B 列 · 隐藏", "订单 · 第 2–3 行 · 分组并折叠 · 第 1 级"];

it("lists each row or column edit when every change can be reviewed in the panel", () => {
  const preview = workbookApprovalText("工作簿修改", [], rows, rows, 2);
  expect(preview.changes?.map(change => change.text?.[0]?.text)).toEqual(rows);
  expect(preview.sourceText).toBe("工作簿修改");
  expect(preview.candidateText).toBe(["工作簿修改", ...rows].join("\n"));
});

it("keeps the complete text diff for mixed edits and bounded samples", () => {
  const mixed = workbookApprovalText("修改", ["旧值"], [...rows, "新值"], rows, 2);
  expect(mixed.changes).toBeUndefined();
  expect(mixed.sourceText).toContain("旧值");
  expect(mixed.candidateText).toContain("新值");
  expect(workbookApprovalText("修改", [], ["重命名工作表", ...rows], rows, 2).changes).toBeUndefined();
  expect(workbookApprovalText("修改", [], rows, rows, 23).changes).toBeUndefined();
  expect(workbookApprovalText("修改", [], [], [], 0).changes).toBeUndefined();
});

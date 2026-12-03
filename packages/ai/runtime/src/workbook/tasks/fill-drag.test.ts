import { expect, it, vi } from "vitest";
import type { QuireAiModelCompletionRequest } from "../../manager/transform/types";
import { generateWorkbookDragFill } from "./fill-drag";

const input = {
  data: [{ row: 1, column: 0, value: "0007", example: true },
    { row: 2, column: 1, value: 40, example: false }],
  targets: [{ row: 2, column: 0 }, { row: 3, column: 0 }]
};

it("sends only captured data and returns typed literal suggestions at the allowed cells", async () => {
  const complete = vi.fn(async (_request: QuireAiModelCompletionRequest) => ({
    text: JSON.stringify([{ cell: "A3", value: "0008" }, { cell: "A4", value: false }])
  }));
  const signal = new AbortController().signal;
  expect(await generateWorkbookDragFill({ complete }, input, signal)).toEqual([
    { row: 2, column: 0, value: "0008" }, { row: 3, column: 0, value: false }
  ]);
  expect(complete).toHaveBeenCalledWith(expect.objectContaining({ signal }));
  expect(JSON.parse(complete.mock.calls[0]![0].prompt)).toEqual({
    data: [{ cell: "A2", value: "0007", example: true }, { cell: "B3", value: 40, example: false }], targets: ["A3", "A4"]
  });
});

it.each([
  [{ cell: "B3", value: "outside" }],
  [{ cell: "A3", value: 8 }, { cell: "A3", value: 9 }],
  [{ cell: "A3", value: { formula: "=1+1" } }]
].map(rows => [rows]))("rejects invalid or repeated destinations", async rows => {
  const complete = async () => ({ text: JSON.stringify(rows) });
  await expect(generateWorkbookDragFill({ complete }, input, new AbortController().signal)).rejects.toHaveProperty("code", "invalid-input");
});

it("discards a reply from a closed preview", async () => {
  const lifetime = new AbortController();
  const complete = async () => {
    lifetime.abort();
    return { text: '[{"cell":"A3","value":1}]' };
  };
  await expect(generateWorkbookDragFill({ complete }, input, lifetime.signal)).rejects.toHaveProperty("name", "AbortError");
});

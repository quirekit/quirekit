/** Revisions deliberately differ only at the end of a long basename. */
export const revisions = [
  { id: "v2", name: "第一季度评审资料与部门联席会议纪要_客户修订稿_v2.docx" },
  { id: "v3", name: "第一季度评审资料与部门联席会议纪要_客户修订稿_v3.docx" },
  { id: "v4", name: "ملاحظات اجتماع اللجنة ومراجعة النسخة النهائية للمشروع v4.docx" }
].map(file => ({ ...file, actions: ["download"] as const }));

export const choices = {
  title: "Choose colors", confirmLabel: "Confirm", selectionMode: "multiple",
  items: [{ value: "red", label: "Red" }, { value: "blue", label: "Blue" }]
} as const;

/** Long enough to exercise scrolling with both a description and a fixed footer. */
export const commandSearch = {
  title: "切换文档", label: "搜索文档", description: "查找最近打开的文档。",
  groups: [{ key: "recent", label: "最近使用", items: Array.from({ length: 24 }, (_, i) => ({
    key: String(i), label: "工作记录 " + (i + 1)
  })) }]
};

/** @returns A mention directory whose previous request can finish after the user edits the draft. */
export function directory() {
  const people = [{ id: "an", label: "安宁", url: "/team/an" }];
  const pending: (() => void)[] = [];
  return {
    find: async (query: string) => {
      if (query === "wait") await new Promise<void>(resolve => pending.push(resolve));
      if (query === "fail") throw new Error("Unavailable");
      return query === "empty" ? [] : people;
    },
    release: () => pending.splice(0).forEach(resolve => resolve())
  };
}

/** @param record - Append a user-visible event. @returns Controllable server responses, including deliberately late replies. */
export function service(record: (message: string) => void) {
  const pending: (() => void)[] = [];
  return {
    submit: ({ signal }: { signal: AbortSignal }) => new Promise<void>(resolve => {
      record("saving");
      signal.addEventListener("abort", () => record("aborted"), { once: true });
      pending.push(resolve);
    }),
    reply: () => pending.shift()?.(),
    onCommit: ({ value }: { value: readonly string[] }) => record("committed-" + value.join("+")),
    onCancel: ({ reason }: { reason: string }) => record("cancelled-" + reason)
  };
}

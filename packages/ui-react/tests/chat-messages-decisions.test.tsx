// @vitest-environment happy-dom
import { act, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireLocaleProvider } from "../src/providers/context";
import { QuireChatConfirmation, QuireChatMessage, QuireChatMessageList, QuireChatQuestion } from "../src/chat/messages";

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

/** @param tree - Pending or settled request. @returns A committed English-language tree. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en">{tree}</QuireLocaleProvider></StrictMode>));
}

/** @param value - New field text. */
function enter(value: string) {
  const input = host.querySelector("textarea")!;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/** @param value - Selected radio or checkbox value. */
function choose(value: string) {
  host.querySelector<HTMLInputElement>('input[value="' + value + '"]')!.click();
}

/** Trigger a single explicit request. */
function submit() {
  host.querySelector("button")!.click();
}

const question = {
  id: "style", kind: "single", title: "Format", options: [{ label: "Article", value: "article" }],
  customOption: { value: "other", label: "Other" }
} as const;

test("review and permission decisions stay pending until accepted by the host", async () => {
  const decide = vi.fn();
  const request = { title: "Review updates", requestId: "r", onDecide: decide };
  await render(<QuireChatConfirmation {...request} state="failed" error="Server busy" intent="review">
    <p>Three headings changed</p>
  </QuireChatConfirmation>);
  expect(host.querySelector('[role="alert"]')?.textContent).toBe("Server busy");
  expect(host.querySelector("button")?.textContent).toBe("Approve");
  const reject = host.querySelectorAll("button")[1]!;
  reject.focus();
  await act(() => reject.click());
  expect(decide).toHaveBeenCalledExactlyOnceWith({ requestId: "r", decision: "reject" });
  expect(host.querySelector("section")?.dataset.state).toBe("failed");
  await render(<QuireChatConfirmation {...request} state="rejected" intent="review" />);
  expect(host.querySelector("button")).toBeNull();
  expect(document.activeElement).toBe(host.querySelector("section"));
  await render(<QuireChatConfirmation {...request} state="submitting" />);
  expect(host.querySelectorAll("button:disabled")).toHaveLength(2);
  await render(<QuireChatConfirmation {...request} state="pending" />);
  expect(host.querySelector("button")?.textContent).toBe("Allow");
  await act(submit);
  expect(decide).toHaveBeenLastCalledWith({ requestId: "r", decision: "approve" });
});

test("custom text is required while selected, retained in the draft and omitted when inactive", async () => {
  const onSubmit = vi.fn();
  const draft = vi.fn();
  await render(<QuireChatQuestion title="Select" requestId="r" state="pending" questions={[question]}
    onDraftChange={draft} onSubmit={onSubmit} />);
  await act(submit);
  expect(host.querySelector('[role="alert"]')?.textContent).toBe("Please answer this question");
  await act(() => choose("other"));
  expect(document.activeElement).toBe(host.querySelector("textarea"));
  await act(submit);
  expect(host.querySelector('[role="alert"]')?.textContent).toBe("Please enter your own answer");
  expect(onSubmit).not.toHaveBeenCalled();
  await act(() => enter(" Report "));
  await act(() => choose("article"));
  expect(host.querySelector("textarea")).toBeNull();
  expect(draft).toHaveBeenLastCalledWith([{ questionId: "style", value: "article", custom: " Report " }]);
  await act(submit);
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ requestId: "r", answers: [{ questionId: "style", value: "article" }] });
  await act(() => choose("other"));
  expect(host.querySelector("textarea")?.value).toBe(" Report ");
  await act(submit);
  expect(onSubmit).toHaveBeenLastCalledWith({ requestId: "r", answers: [{ questionId: "style", value: "other", custom: "Report" }] });
});

test("controlled edits can submit in one event and yield to a new draft", async () => {
  const onSubmit = vi.fn();
  const request = { title: "Select", requestId: "r", questions: [question], onSubmit };
  await render(<QuireChatQuestion {...request} state="pending" draft={[]} onDraftChange={submit} />);
  await act(() => choose("article"));
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ requestId: "r", answers: [{ questionId: "style", value: "article" }] });
  await render(<QuireChatQuestion {...request} state="failed" draft={[{ questionId: "style", value: "other", custom: "New" }]} />);
  expect(host.querySelector("textarea")?.value).toBe("New");
  await render(<QuireChatQuestion {...request} state="expired" draft={[]} />);
  expect(host.querySelector("button")).toBeNull();
  expect(host.querySelectorAll("input:disabled")).toHaveLength(2);
});

test("multiple selections submit in question order, including blank optional responses", async () => {
  const onSubmit = vi.fn();
  const multi = { ...question, kind: "multiple" as const };
  await render(<QuireChatQuestion title="Select" requestId="r" state="pending"
    questions={[{ id: "note", kind: "text", title: "Notes", required: false }, multi]} onSubmit={onSubmit} />);
  await act(() => choose("article"));
  await act(submit);
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ requestId: "r", answers: [
    { questionId: "note", value: "" }, { questionId: "style", value: ["article"] }
  ] });
});

test("request and branch changes clear local drafts and preserve scoped events", async () => {
  const draft = vi.fn();
  const onSubmit = vi.fn();
  /** @param selectedId - Accepted branch. @param requestId - Active request. @returns One question nested in a message. */
  function tree(selectedId: string, requestId: string) {
    return <QuireChatMessage author="A" messageId="m" branch={{ selectedId, ids: ["first", "second"] }}
      onQuestionDraftChange={draft} onQuestionSubmit={onSubmit} parts={[{
        id: "p", kind: "question", title: "Select", requestId, state: "pending",
        questions: [{ kind: "text", id: "note", title: "Notes" }]
      }]} />;
  }
  await render(tree("first", "r"));
  await act(() => enter("example"));
  const answer = { messageId: "m", partId: "p", answers: [{ questionId: "note", value: "example" }] };
  expect(draft).toHaveBeenCalledExactlyOnceWith(answer);
  await act(submit);
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ ...answer, requestId: "r" });
  await render(tree("second", "r"));
  expect(host.querySelector("textarea")?.value).toBe("");
  await act(() => enter("another"));
  await render(tree("second", "new"));
  expect(host.querySelector("textarea")?.value).toBe("");
});

test("transcript prompts forward host requests and expose confirmed answers only on demand", async () => {
  const open = vi.fn();
  const decide = vi.fn();
  const request = { title: "Select", requestId: "r", presentation: "prompt", questions: [question] } as const;
  await render(<QuireChatMessageList messages={[{ messageId: "m", author: "A", parts: [
    { id: "p", kind: "question", ...request, state: "pending" },
    { id: "c", kind: "confirmation", title: "Review", requestId: "r2", state: "pending" }
  ] }]} onQuestionOpen={open} onConfirmationDecision={decide} />);
  expect(host.querySelector("input")).toBeNull();
  await act(submit);
  expect(open).toHaveBeenCalledExactlyOnceWith({ requestId: "r", messageId: "m", partId: "p" });
  await act(() => host.querySelectorAll("button")[1]!.click());
  expect(decide).toHaveBeenCalledExactlyOnceWith({ requestId: "r2", messageId: "m", partId: "c", decision: "approve" });
  await render(<QuireChatQuestion {...request} state="answered" answers={[{ questionId: "style", value: "article" }]} />);
  expect(host.querySelector("dl")).toBeNull();
  await act(submit);
  expect(host.querySelector("dd")?.textContent).toBe("Article");
  await act(submit);
  expect(host.querySelector("dl")).toBeNull();
});

import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  QuireAttachments, QuireChatComposer, QuireChatRichInput, QuireChoicePicker, QuireCommandPaletteDialog, QuireCommentDraft, QuireStatistic, QuireThemeProvider
} from "@quirekit/ui-react";
import { themes } from "./document";
import { choices, commandSearch, directory, revisions, service } from "./task-service";
import "@quirekit/ui-react/styles.css";

/** @returns A controlled owner that can close the panel independently during a save. */
function Tasks() {
  const [events, log] = useState<string[]>([]);
  const [open, change] = useState(false);
  const [count, setCount] = useState(999);
  const [people] = useState(directory);
  const [busy, setBusy] = useState(false);
  const [requests] = useState(() => service(event => log(previous => [...previous, event])));
  const { reply, ...handlers } = requests;
  return <QuireThemeProvider theme={themes.dark}>
    <QuireChoicePicker {...choices} {...handlers} open={open} onOpenChange={change} trigger={<button>Pick</button>} />
    <button onClick={() => change(false)}>Close host</button>
    <button onClick={reply}>Reply</button>
    <output>{events.join(",")}</output>
    <QuireAttachments items={revisions} onAction={({ attachmentId }) => {
      log(previous => [...previous, attachmentId]);
      setCount(n => n + 1);
    }} />
    <QuireStatistic title="下载次数" value={count} reserveValue={1000} suffix="次" />
    <QuireCommentDraft autofocus={false} mentions={people.find} onSubmit={body => log(previous => [...previous, body])} />
    <button onClick={people.release}>Finish lookup</button>
    <QuireChatComposer label="Chat" busy={busy} onSubmit={() => setBusy(true)} onStop={() => setBusy(false)} />
    <QuireChatRichInput label="References" resolveCandidates={() => [{ key: "item", label: "Document" }]} />
    <QuireCommandPaletteDialog {...commandSearch} onSelect={item => log(previous => [...previous, item.key])} trigger={<button>查找</button>} footer="按 Esc 取消" />
  </QuireThemeProvider>;
}

createRoot(document.getElementById("react")!).render(<StrictMode><Tasks /></StrictMode>);

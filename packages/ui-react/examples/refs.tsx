import { StrictMode, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  QuireAttachments, QuireButton, QuireCarousel, QuireChatMessageList, QuireInputNumber, type QuireChatMessageListHandle
} from "@quirekit/ui-react";
import "@quirekit/ui-react/styles.css";

/** @returns Native and imperative focus targets sharing the lifetime of two removable records. */
function References() {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<QuireChatMessageListHandle>(null);
  const [found, setFound] = useState<boolean>();
  const [files, setFiles] = useState(() => ["a", "b"].map(id => ({ id, name: id + ".txt", actions: ["remove"] as const })));
  return <>
    <QuireInputNumber label="Quantity" ref={input} />
    <QuireButton onClick={() => input.current?.focus()}>Edit quantity</QuireButton>
    <QuireAttachments items={files} onAction={({ attachmentId }) => setFiles(items => items.filter(item => item.id !== attachmentId))} />
    <QuireChatMessageList ref={list} messages={files.map(item => ({ messageId: item.id, author: item.name }))}
      renderMessage={({ message }) => message.author} />
    <QuireButton onClick={() => setFound(list.current?.scrollToMessage("a"))}>Find first message</QuireButton>
    <output>{String(found)}</output>
    <QuireCarousel effect="card" label="Gallery" items={[{ key: "a", label: "First" }, { key: "b", label: "Second" }]} />
  </>;
}

createRoot(document.getElementById("react")!).render(<StrictMode><References /></StrictMode>);

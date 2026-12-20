import { SaxesParser, type SaxesTagNS } from "saxes";
import { spreadNs } from "../../opc/xml";
import { partChunks } from "../archive/part";
import type { Member } from "../archive/types";

/** @param file - Local archive. @param part - Worksheet, style sheet or shared string table.
 * @param root - Required SpreadsheetML root. @param signal - Task lifetime.
 * @param progress - Decoded byte consumer. @param open - Start element transition.
 * @param close - End element transition. @param text - Literal content consumer.
 * @param afterPrefix - Read the worksheet once a bounded prefix of the shared table is available. */
export async function scanXml(file: Blob, part: Member, root: string, signal: AbortSignal | undefined, progress: (bytes: number) => void,
  open: (tag: SaxesTagNS, stack: readonly string[]) => void, close: (stack: readonly string[]) => void, text: (value: string) => void,
  afterPrefix?: () => Promise<void>): Promise<void> {
  const parser = new SaxesParser({ xmlns: true });
  const stack: string[] = [];
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let lastTag = 0;
  parser.on("doctype", () => { throw new Error("XLSX 包含不支持的文档类型声明。"); });
  parser.on("opentag", tag => {
    const local = tag.uri === spreadNs ? tag.local : "";
    if (stack.length === 0 && local !== root || stack.length > 64) throw new Error("XLSX 部件结构无效。");
    lastTag = parser.position;
    stack.push(local);
    open(tag, stack);
  });
  parser.on("closetag", () => { lastTag = parser.position; close(stack); stack.pop(); });
  parser.on("text", text);
  parser.on("cdata", text);
  // Preserve both XML and UTF-8 state across the pause, including a run split inside a character.
  let prefix = afterPrefix ? 8192 : 0;
  for await (const data of partChunks(file, part, signal)) {
    for (let start = 0; start < data.length;) {
      const length = Math.min(prefix || 65536, data.length - start);
      parser.write(decoder.decode(data.subarray(start, start + length), { stream: true }));
      if (parser.position - lastTag > 1024 * 1024) throw new Error("XLSX 包含过长的标记或文本。");
      start += length;
      progress(length);
      if (prefix && (prefix -= length) === 0) {
        await afterPrefix!();
        signal?.throwIfAborted();
      }
    }
  }
  parser.write(decoder.decode()).close();
  if (prefix) await afterPrefix!();
}

/** @param stack - Active XML path. @param at - Depth of the inline or shared string container.
 * @returns Whether the current node contributes to the literal, excluding phonetic annotations. */
export function isRun(stack: readonly string[], at: number): boolean {
  return stack.length === at + 1 && stack[at] === "t"
    || stack.length === at + 2 && stack[at] === "r" && stack[at + 1] === "t";
}

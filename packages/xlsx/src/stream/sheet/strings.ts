import { decodeXlsxText } from "../../worksheet/text";
import type { Member } from "../archive/types";
import type { createBlocks } from "./blocks";
import { isRun, scanXml } from "./xml";

const invalid = "XLSX 的共享字符串索引无效。";
const pageSize = 256, pageBytes = pageSize * Uint32Array.BYTES_PER_ELEMENT + 128;

/** @param blocks - The selected worksheet and its shared memory allowance.
 * @param part - Native string table, if present.
 * @returns A per-scan reference index and a single pass over the table around worksheet decoding. */
export function sharedStrings(blocks: ReturnType<typeof createBlocks>, part: Member | undefined) {
  const pages = new Map<number, Uint32Array>();
  const prefix: string[] = [];
  let prefixBytes = 0, count = 0, missing = 0;

  /** @param index - Native shared string position. @returns A stable local slot, even for repeated references. */
  function reference(index: number): number {
    if (!part || !Number.isSafeInteger(index) || index < 0 || index >= part.length) throw new Error(invalid);
    const key = Math.floor(index / pageSize), offset = index % pageSize;
    let page = pages.get(key);
    if (!page) {
      blocks.reserve(pageBytes);
      pages.set(key, page = new Uint32Array(pageSize));
    }
    // Zero denotes an unused offset. Allocations are bounded by the sheet budget before any text arrives.
    if (!page[offset]) {
      const text = prefix[index];
      if (text === undefined) missing++;
      page[offset] = 1 + (text === undefined ? blocks.pending() : blocks.store(text));
    }
    return page[offset]! - 1;
  }

  /** @param file - Original immutable file. @param signal - Current scan lifetime.
   * @param progress - Actual bytes parsed. @param worksheet - Builds the reference pages. */
  async function scan(file: Blob, signal: AbortSignal | undefined, progress: (bytes: number) => void,
    worksheet: () => Promise<void>): Promise<void> {
    if (!part) return worksheet();
    let run = "", literal = "", reading = false, priming = true;
    // Keep separate XML text state while the decoder is suspended, even partway through a rich run.
    await scanXml(file, part, "sst", signal, progress, (_, stack) => {
      if (stack[1] === "si" && isRun(stack, 2)) reading = true;
    }, stack => {
      if (stack[1] !== "si") return;
      if (isRun(stack, 2)) { literal += decodeXlsxText(run); reading = false; run = ""; }
      if (stack.length !== 2) return;
      if (priming) {
        const cost = 64 + 2 * literal.length;
        blocks.reserve(cost);
        prefixBytes += cost;
        prefix.push(literal);
      } else {
        const slot = pages.get(Math.floor(count / pageSize))?.[count % pageSize];
        if (slot) { blocks.resolve(slot - 1, literal); missing--; }
      }
      count++; literal = "";
    }, text => {
      if (reading) run += text;
      if (run.length + literal.length > 262144) throw new Error("XLSX 单元格文本过长。");
    }, async () => {
      await worksheet();
      priming = false;
      prefix.length = 0;
      blocks.reserve(-prefixBytes);
    });
    // Always exhaust and verify the table, including entries belonging only to other sheets.
    if (missing) throw new Error(invalid);
    blocks.reserve(-pages.size * pageBytes);
    pages.clear();
  }

  return { reference, scan };
}

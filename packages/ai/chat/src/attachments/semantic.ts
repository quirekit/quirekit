import type { AiChatAttachmentOptions, AiChatFilePart } from "./types";

/** @param vector - One vector from an application-supplied local encoder. @returns A normalized finite vector. */
function normalized(vector: ArrayLike<number> | undefined): Float32Array {
  if (!vector?.length || vector.length > 16384) throw new Error("Invalid embedding dimensions.");
  const values = Float32Array.from(vector);
  const length = Math.sqrt(values.reduce((sum, item) => sum + item * item, 0));
  if (!Number.isFinite(length) || !length) throw new Error("Invalid embedding.");
  return values.map(item => item / length);
}

/** @param encode - Local embedding function. @returns A bounded ranker whose cache follows the lifetime of the parsed sections. */
export function createAiChatSemanticRank(encode: NonNullable<AiChatAttachmentOptions["embed"]>): NonNullable<AiChatAttachmentOptions["rank"]> {
  const cache = new WeakMap<AiChatFilePart, Float32Array>();
  return async (query, sections, signal) => {
    signal.throwIfAborted();
    const target = normalized((await encode([query], signal))[0]);
    const hits: { index: number; score: number }[] = [];
    // Limit both the encoder batch and the text sampled per section. Full text stays available to exact retrieval.
    for (let start = 0; start < sections.length; start += 8) {
      signal.throwIfAborted();
      const batch = sections.slice(start, start + 8);
      const missing = batch.filter(item => !cache.has(item));
      if (missing.length) {
        const vectors = await encode(missing.map(item => item.name.slice(0, 160) + "\n" + item.text.slice(0, 2048)), signal);
        signal.throwIfAborted();
        missing.forEach((item, i) => cache.set(item, normalized(vectors[i])));
      }
      batch.forEach((item, i) => {
        const row = cache.get(item)!;
        if (row.length !== target.length) throw new Error("Encoder dimensions changed.");
        const score = row.reduce((sum, value, j) => sum + value * target[j]!, 0);
        if (score > 0) hits.push({ index: start + i, score });
      });
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, 8).map(hit => hit.index);
  };
}

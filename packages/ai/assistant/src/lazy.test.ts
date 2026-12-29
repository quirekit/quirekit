import { expect, it, vi } from "vitest";
import { quireAiFailedChunk, createQuireAiImport } from "./lazy";

const base = "https://app.test/assets/entry-TRi107G2.js";
const chunk = "https://app.test/assets/conversation-bXj25_7a.js";
const prefix = "Failed to fetch dynamically imported module: ";

it("recognizes only local network failures for this panel entry", () => {
  for (const message of [prefix, "error loading dynamically imported module: "]) {
    const error = new TypeError(message + chunk);
    expect(quireAiFailedChunk(error, "conversation", base)?.href).toBe(chunk);
    expect(quireAiFailedChunk(error, "runtime", base)).toBeUndefined();
    expect(quireAiFailedChunk(error, "conversation", "data:text/javascript,")).toBeUndefined();
  }
  expect(quireAiFailedChunk(new Error(prefix + chunk), "conversation", base)).toBeUndefined();
  for (const url of [
    chunk.replace("app.", "other."), chunk.replace("app.", "name:pass@app."),
    chunk.replace("/assets/", "/other/"), chunk.replace(".js", ".css"),
    chunk + "?callback=x", chunk + "#other", "https://[", "invalid"
  ]) expect(quireAiFailedChunk(new TypeError(prefix + url), "conversation", base)).toBeUndefined();
});

it("shares an outstanding request and clears only rejected attempts", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce("connected");
  const request = createQuireAiImport("runtime", load, base);
  const first = request();
  expect(request()).toBe(first);
  await expect(first).rejects.toThrow("offline");
  await expect(request()).resolves.toBe("connected");
  await expect(request()).resolves.toBe("connected");
  expect(load).toHaveBeenCalledTimes(2);
});

it("recovers WebKit downloads only when the exact source was declared", () => {
  const source = "https://app.test/editor/task.ts";
  const offline = new TypeError("Importing a module script failed.");
  expect(quireAiFailedChunk(offline, "proposal", source, true)?.href).toBe("https://app.test/editor/proposal.ts");
  expect(quireAiFailedChunk(offline, "proposal", source)).toBeUndefined();
  expect(quireAiFailedChunk(offline, "proposal", base, true)).toBeUndefined();
  expect(quireAiFailedChunk(offline, "../proposal", source, true)).toBeUndefined();
  expect(quireAiFailedChunk(new TypeError(prefix + source), "proposal", source, true)).toBeUndefined();
  expect(quireAiFailedChunk(new Error(offline.message), "proposal", source, true)).toBeUndefined();
});

it("matches a unique local WebKit preload and declines ambiguous chunks", () => {
  const offline = new TypeError("Importing a module script failed.");
  const links = [chunk, chunk.replace("app.", "other."), chunk + "?other", "data:text/javascript,", "invalid"];
  vi.stubGlobal("document", { head: { querySelectorAll: () => links.map(href => ({ href })) } });
  try {
    expect(quireAiFailedChunk(offline, "conversation", base, true)?.href).toBe(chunk);
    expect(quireAiFailedChunk(offline, "runtime", base, true)).toBeUndefined();
    expect(quireAiFailedChunk(offline, "conversation", base)).toBeUndefined();
    links.push(chunk.replace("bXj25_7a", "Zh02b_7e"));
    expect(quireAiFailedChunk(offline, "conversation", base, true)).toBeUndefined();
  } finally {
    vi.unstubAllGlobals();
  }
});

import { acceptInkReading, prepareSearchPage, type SearchPage, type BookSearchIndex } from "@quirekit/whiteboard";
import type { SearchJob } from "./types";
import { searchRenderer } from "./render";

/** @param task - Scope and local services. @param i - Page position.
 * @returns Active note revisions for this page only. */
function passages(task: SearchJob, i: number) {
  const { entry, signal, services } = task;
  signal.throwIfAborted();
  return services?.notes?.(entry.id, entry.pages[i]!.id, signal) ?? { key: "", rows: [] };
}

/** @param job - Local catalog read. @param previous - Latest private cache.
 * @returns Local rows, ready even if network requests subsequently fail. */
async function localPages(job: SearchJob, previous: BookSearchIndex): Promise<BookSearchIndex> {
  const { signal, entry, owner, connection, publish } = job;
  const known = new Map(previous.pages.map((p) => [p.id, p]));
  const pages: SearchPage[] = [];
  let source: Awaited<ReturnType<typeof connection.library.source>> | undefined;
  for (const [i, info] of entry.pages.entries()) {
    const notes = passages(job, i),
      old = known.get(info.id);
    if (old?.stamp === info.stamp && old.notes === notes.key) {
      pages.push(old);
      continue;
    }
    source ??= await connection.library.source(entry);
    signal.throwIfAborted();
    const { scene } = await source.load(i);
    signal.throwIfAborted();
    const plan = prepareSearchPage(info, scene, old, notes.rows, notes.key);
    if (plan.page.rows.some((r) => !r.preview && r.origin !== "text")) {
      const render = searchRenderer(owner, scene, signal);
      try {
        pages.push(await render.previews(plan.page));
      } finally {
        render.close();
      }
    } else pages.push(plan.page);
    if (i % 12 === 11) publish({ ...previous, pages: [...pages] }, "building", i + 1);
  }
  signal.throwIfAborted();
  if (pages.length === previous.pages.length && pages.every((p, i) => p === previous.pages[i])) return previous;
  return connection.search.save(entry, { ...previous, pages });
}

/** @param job - Current account and book. @param index - Last durable token.
 * @param i - One pending page. @returns A complete local page, never a partial model reply. */
async function transcribe(job: SearchJob, index: BookSearchIndex, i: number): Promise<SearchPage> {
  const { entry, connection, signal, owner, services } = job;
  if (!services?.read) throw Error("no-ink-reader");
  const verify = async () => {
    signal.throwIfAborted();
    await connection.search.verify(entry, index);
    signal.throwIfAborted();
  };
  await verify();
  const before = passages(job, i),
    info = entry.pages[i]!;
  const { scene } = await connection.library.page(entry, i);
  signal.throwIfAborted();
  const plan = prepareSearchPage(info, scene, index.pages[i], before.rows, before.key);
  const render = searchRenderer(owner, scene, signal);
  try {
    const page = plan.pending.length
      ? acceptInkReading(plan, await services.read(render.context(entry.id, info.id, plan.pending, verify)))
      : plan.page;
    await verify();
    if (passages(job, i).key !== before.key) throw Error("notes-changed");
    return await render.previews(page);
  } finally {
    render.close();
  }
}

/** @param job - Job independent of any mounted drawing surface.
 * @returns Finishes after local recovery or the final authorized page. */
export async function scanBook(job: SearchJob): Promise<void> {
  const { connection, entry, signal, owner, publish } = job;
  let index = await connection.search.read(entry);
  signal.throwIfAborted();
  publish(index, "building", 0);
  index = await localPages(job, index);
  signal.throwIfAborted();
  if (index.mode === "auto") {
    for (let i = 0; i < index.pages.length; i++) {
      if (!index.pages[i]!.pending) continue;
      if (owner.defaultView?.navigator.onLine === false) {
        publish(index, "offline", i);
        return;
      }
      publish(index, "reading", i);
      const page = await transcribe(job, index, i);
      signal.throwIfAborted();
      const pages = index.pages.slice();
      pages[i] = page;
      index = await connection.search.save(entry, { ...index, pages });
      signal.throwIfAborted();
    }
  }
  publish(index, "ready", entry.pages.length);
}

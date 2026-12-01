import type { QuireAiSessionFileEntry, QuireAiSessionFiles } from "@quirekit/ai-orchestrator-pi";
import { sessionFileStore, type QuireAiConversationDatabase } from "./database";

/** One stored file or directory of the model's sessions. */
interface SessionFileRow {
  /** Absolute path. */
  readonly path: string;
  /** Object kind. */
  readonly kind: "file" | "directory";
  /** File text; empty for directories. */
  readonly content: string;
  /** Modification time in milliseconds since the Unix epoch. */
  readonly mtimeMs: number;
}

/**
 * Keeps the model's session files in the browser, so a conversation's model memory survives reloads. Directories are
 * explicit rows or implied by the files under them.
 * @param database - Conversation database.
 * @returns Host files for stored Pi sessions.
 */
export function createQuireAiIndexedDbSessionFiles(database: QuireAiConversationDatabase): QuireAiSessionFiles {
  const all = () => database.run<SessionFileRow[]>(sessionFileStore, "readonly", store => store.getAll());
  const row = (path: string) => database.run<SessionFileRow | undefined>(sessionFileStore, "readonly", store => store.get(path));
  const put = (value: SessionFileRow) => database.run(sessionFileStore, "readwrite", store => store.put(value));
  /** @param path - Path. @param value - Row. @returns The entry a host reports for it. */
  const entry = (path: string, value: Pick<SessionFileRow, "kind" | "content" | "mtimeMs">): QuireAiSessionFileEntry =>
    ({ name: path.split("/").at(-1) ?? "", kind: value.kind, size: new TextEncoder().encode(value.content).length, mtimeMs: value.mtimeMs });
  return {
    async info(path) {
      const found = await row(path);
      if (found !== undefined) return entry(path, found);
      const children = (await all()).some(item => item.path.startsWith(`${path}/`));
      return children ? entry(path, { kind: "directory", content: "", mtimeMs: 0 }) : null;
    },
    async list(path) {
      const names = new Map<string, QuireAiSessionFileEntry>();
      for (const item of await all()) {
        if (!item.path.startsWith(`${path}/`)) continue;
        const [name, ...rest] = item.path.slice(path.length + 1).split("/");
        if (!name) continue;
        names.set(name, rest.length === 0 ? entry(item.path, item) : names.get(name) ?? entry(`${path}/${name}`, { kind: "directory", content: "", mtimeMs: item.mtimeMs }));
      }
      return [...names.values()];
    },
    async read(path) {
      const found = await row(path);
      return found?.kind === "file" ? found.content : null;
    },
    async append(path, content) {
      const found = await row(path);
      await put({ path, kind: "file", content: (found?.content ?? "") + content, mtimeMs: Date.now() });
    },
    async write(path, content) { await put({ path, kind: "file", content, mtimeMs: Date.now() }); },
    async rename(from, to) {
      const found = await row(from);
      if (found === undefined) return;
      await put({ ...found, path: to, mtimeMs: Date.now() });
      await database.run(sessionFileStore, "readwrite", store => store.delete(from));
    },
    async createDir(path) {
      if ((await row(path)) === undefined) await put({ path, kind: "directory", content: "", mtimeMs: Date.now() });
    },
    async remove(path, recursive) {
      const paths = recursive ? (await all()).map(item => item.path).filter(item => item === path || item.startsWith(`${path}/`)) : [path];
      await database.run(sessionFileStore, "readwrite", store => { for (const item of paths) store.delete(item); return () => undefined; });
    }
  };
}

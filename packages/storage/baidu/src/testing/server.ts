import { md5 } from "@noble/hashes/legacy.js";
import { bytesToHex } from "@noble/hashes/utils.js";

/** One file or directory of the simulated drive, keyed by absolute path. */
export interface FakeBaiduNode {
  /** Identifier. */
  readonly fsId: number;
  /** Entry kind. */
  readonly kind: "file" | "directory";
  /** Content of files. */
  readonly content?: Uint8Array;
  /** Modification time in Unix seconds, increased on every change. */
  readonly mtime: number;
}

/** Simulated Netdisk that answers the documented endpoints as `fetch`. */
export interface FakeBaiduServer {
  /** Fetch that answers like the Netdisk. */
  readonly fetch: typeof fetch;
  /** Drive content by absolute path; `/` is the root. */
  readonly nodes: Map<string, FakeBaiduNode>;
  /** Tokens the server accepts. */
  readonly tokens: Set<string>;
  /** Refresh tokens that still work. */
  readonly refreshTokens: Set<string>;
  /** Folders granted by the next authorization. */
  authorizedPaths: string[];
  /** Calls by `method`, or by path for downloads and token endpoints. */
  readonly calls: string[];
  /**
   * Changes a file as another client would.
   *
   * @param path - Absolute path.
   * @param content - New text.
   */
  replace(path: string, content: string): void;
}

/**
 * @returns A simulated drive with one valid token, `token-0`.
 */
export function createFakeBaiduServer(): FakeBaiduServer {
  let clock = 1_700_000_000;
  let ids = 1;
  let issued = 0;
  const nodes = new Map<string, FakeBaiduNode>([["/", { fsId: 0, kind: "directory", mtime: clock }]]);
  const uploads = new Map<string, Map<number, Uint8Array>>();
  const parentOf = (path: string): string => path.slice(0, path.lastIndexOf("/")) || "/";
  const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const put = (path: string, node: Omit<FakeBaiduNode, "mtime" | "fsId">, fsId = ids++): void => {
    for (let parent = parentOf(path); !nodes.has(parent); parent = parentOf(parent)) nodes.set(parent, { fsId: ids++, kind: "directory", mtime: clock });
    nodes.set(path, { ...node, fsId, mtime: ++clock });
  };
  const item = (path: string, node: FakeBaiduNode): Record<string, unknown> => ({
    fs_id: node.fsId, path, server_filename: path.slice(path.lastIndexOf("/") + 1), isdir: node.kind === "directory" ? 1 : 0,
    size: node.content?.byteLength ?? 0, server_mtime: node.mtime, ...(node.content ? { md5: bytesToHex(md5(node.content)) } : {})
  });
  const issue = (): Record<string, unknown> => {
    issued += 1;
    server.tokens.add(`token-${issued}`);
    server.refreshTokens.add(`refresh-${issued}`);
    return { errno: 0, access_token: `token-${issued}`, refresh_token: `refresh-${issued}`, expires_in: 2_592_000, scope: "basic,netdisk", authorized_paths: server.authorizedPaths };
  };
  const children = (dir: string): [string, FakeBaiduNode][] =>
    [...nodes].filter(([path]) => path !== "/" && parentOf(path) === dir).sort(([left], [right]) => left.localeCompare(right));

  // Phase 1: every endpoint the plugin uses, answering as the documentation describes.
  const answer = async (url: URL, request: Request): Promise<Response> => {
    const method = url.searchParams.get("method") ?? url.pathname;
    server.calls.push(method);
    if (url.pathname.startsWith("/xpan/oauth/")) {
      const body = await request.json() as Record<string, string>;
      if (url.pathname.endsWith("code2token")) return json(body["code"] === "granted" ? issue() : { errno: 20034 }, body["code"] === "granted" ? 200 : 400);
      if (!server.refreshTokens.delete(body["refresh_token"] ?? "")) return json({ errno: 20037 }, 401);
      return json(issue());
    }
    if (!server.tokens.has(url.searchParams.get("access_token") ?? "")) return json({ errno: -6 });
    const form = request.method === "POST" && !url.pathname.endsWith("superfile2") ? new URLSearchParams(await request.text()) : new URLSearchParams();
    if (method === "uinfo") return json({ errno: 0, baidu_name: "me", vip_type: 0 });
    if (method === "list") {
      const dir = url.searchParams.get("dir")!;
      if (nodes.get(dir)?.kind !== "directory") return json({ errno: -9 });
      const start = Number(url.searchParams.get("start") ?? 0);
      return json({ errno: 0, list: children(dir).slice(start, start + Number(url.searchParams.get("limit") ?? 1000)).map(([path, node]) => item(path, node)) });
    }
    if (method === "filemetas") {
      const [fsId] = JSON.parse(url.searchParams.get("fsids")!) as number[];
      return json({ errno: 0, list: [{ fs_id: fsId, dlink: `https://d.pcs.baidu.com/file/${fsId}?fid=${fsId}&sign=a%2Bb` }] });
    }
    if (url.pathname.startsWith("/file/")) {
      if (url.searchParams.get("sign") !== "a+b") return json({ errno: 31362 }, 403);
      const found = [...nodes.values()].find(node => String(node.fsId) === url.pathname.slice(6));
      return found?.content ? new Response(found.content.slice()) : json({ errno: -9 }, 404);
    }
    if (method === "precreate") {
      const blocks = JSON.parse(form.get("block_list")!) as string[];
      const uploadid = `upload-${ids++}`;
      uploads.set(uploadid, new Map());
      return json({ errno: 0, uploadid, return_type: 1, block_list: blocks.map((_, index) => index) });
    }
    if (method === "locateupload") return json({ error_code: 0, servers: [{ server: "https://c3.pcs.baidu.com" }] });
    if (method === "upload") {
      const file = (await request.formData()).get("file") as Blob;
      const bytes = new Uint8Array(await file.arrayBuffer());
      uploads.get(url.searchParams.get("uploadid")!)?.set(Number(url.searchParams.get("partseq")), bytes);
      return json({ md5: bytesToHex(md5(bytes)) });
    }
    if (method === "create") {
      const path = form.get("path")!;
      const existing = nodes.get(path);
      if (form.get("isdir") === "1") {
        if (existing !== undefined) return json({ errno: -8 });
        put(path, { kind: "directory" });
        return json({ errno: 0, path, isdir: 1 });
      }
      if (existing !== undefined && (form.get("rtype") ?? "0") === "0") return json({ errno: -8 });
      const parts = uploads.get(form.get("uploadid")!)!;
      const expected = JSON.parse(form.get("block_list")!) as string[];
      const blocks = expected.map((_, index) => parts.get(index) ?? new Uint8Array());
      if (blocks.some((block, index) => bytesToHex(md5(block)) !== expected[index])) return json({ errno: 31363 });
      const content = new Uint8Array(blocks.reduce((total, block) => total + block.byteLength, 0));
      blocks.reduce((offset, block) => { content.set(block, offset); return offset + block.byteLength; }, 0);
      if (content.byteLength !== Number(form.get("size"))) return json({ errno: 31190 });
      put(path, { kind: "file", content });
      return json({ errno: 0, path, isdir: 0 });
    }
    if (method === "filemanager") {
      const list = JSON.parse(form.get("filelist")!) as ({ path: string; dest: string; newname: string } | string)[];
      const info = list.map(entry => {
        const from = typeof entry === "string" ? entry : entry.path;
        if (!nodes.has(from)) return { errno: -9, path: from };
        const moved = [...nodes].filter(([path]) => path === from || path.startsWith(`${from}/`));
        for (const [path] of moved) nodes.delete(path);
        if (typeof entry === "string") return { errno: 0, path: from };
        const to = `${entry.dest === "/" ? "" : entry.dest}/${entry.newname}`;
        if (nodes.has(to)) {
          for (const [path, node] of moved) nodes.set(path, node);
          return { errno: -8, path: from };
        }
        for (const [path, node] of moved) nodes.set(to + path.slice(from.length), node);
        return { errno: 0, path: from };
      });
      return json({ errno: info.some(entry => entry.errno !== 0) ? 12 : 0, info });
    }
    return json({ errno: 2 }, 400);
  };

  const server: FakeBaiduServer = {
    nodes, tokens: new Set(["token-0"]), refreshTokens: new Set(["refresh-0"]), authorizedPaths: ["/"], calls: [],
    replace: (path, content) => put(path, { kind: "file", content: new TextEncoder().encode(content) }, nodes.get(path)?.fsId),
    fetch: async (input, init) => {
      const request = new Request(input, init);
      request.signal.throwIfAborted();
      return answer(new URL(request.url), request);
    }
  };
  return server;
}

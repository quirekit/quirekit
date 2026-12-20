/** Ways real servers deviate from the ideal one. */
export interface WebdavServerQuirks {
  /** Does not report an entity tag after a write, like Apache. */
  readonly silentWrites?: boolean;
  /** Marks every entity tag as weak and refuses weak tags in `If-Match`. */
  readonly weakTags?: boolean;
  /** Accepts every write whatever its conditions. */
  readonly ignoresConditions?: boolean;
  /** Reports no entity tags at all. */
  readonly untagged?: boolean;
  /** Answers with another prefix and absolute addresses. */
  readonly absoluteAddresses?: boolean;
  /** Takes files only inside folders, like Nutstore. */
  readonly foldersOnlyAtRoot?: boolean;
  /** Refuses every change. */
  readonly readOnly?: boolean;
}

/** In-memory WebDAV server reached through `fetch`. */
export interface WebdavServer {
  /** Fetch that reaches only this server. */
  readonly fetch: typeof fetch;
  /** Content by decoded path; directories are null. */
  readonly nodes: Map<string, { readonly content: Uint8Array<ArrayBuffer>; readonly revision: number } | null>;
  /** Every request as `METHOD path`. */
  readonly requests: string[];
  /**
   * @param path - File path below the root.
   * @param text - New content.
   */
  replace(path: string, text: string): void;
}

/**
 * Creates a server at `https://dav.test/files/` that expects the user `me` with the password `秘密`.
 *
 * @param quirks - Deviations to simulate.
 * @returns The server.
 */
export function createWebdavServer(quirks: WebdavServerQuirks = {}): WebdavServer {
  const root = "/files";
  const nodes: WebdavServer["nodes"] = new Map([["", null]]);
  const requests: string[] = [];
  let revisions = 0;
  const parent = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf("/")));
  const tag = (path: string): string | undefined => {
    const node = nodes.get(path);
    return node == null || quirks.untagged ? undefined : `${quirks.weakTags ? "W/" : ""}"r${node.revision}"`;
  };
  const locate = (url: string): string => decodeURIComponent(new URL(url).pathname).slice(root.length + 1).replace(/\/$/u, "");
  const below = (path: string): string[] => [...nodes.keys()].filter(key => key !== "" && (path === "" || key.startsWith(`${path}/`)));
  const replace = (path: string, content: Uint8Array<ArrayBuffer>): void => { nodes.set(path, { content, revision: ++revisions }); };

  const describe = (path: string): string => {
    const node = nodes.get(path);
    const encoded = `${root}/${path.split("/").map(encodeURIComponent).join("/")}${node === null && path !== "" ? "/" : ""}`;
    const etag = tag(path);
    const properties = node == null
      ? "<d:resourcetype><d:collection/></d:resourcetype>"
      : `<d:resourcetype/><d:getcontentlength>${node.content.length}</d:getcontentlength>${etag === undefined ? "" : `<d:getetag>${etag}</d:getetag>`}`;
    return `<d:response><d:href>${quirks.absoluteAddresses ? "https://dav.test" : ""}${encoded.replaceAll("&", "&amp;")}</d:href><d:propstat><d:prop>${properties}</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`;
  };
  const conditionsFail = (path: string, headers: Headers): boolean => {
    if (quirks.ignoresConditions) return false;
    const [match, none, state] = ["if-match", "if-none-match", "if"].map(name => headers.get(name));
    if (none === "*" && nodes.has(path)) return true;
    if (match != null && (match.startsWith("W/") || match !== tag(path) || quirks.weakTags === true)) return true;
    return state != null && !state.includes(`([${tag(path)}])`);
  };

  const handle = async (request: Request): Promise<Response> => {
    const path = locate(request.url);
    requests.push(`${request.method} ${path}`);
    const credentials = btoa(String.fromCharCode(...new TextEncoder().encode("me:秘密")));
    if (request.headers.get("authorization") !== `Basic ${credentials}`) return new Response(null, { status: 401 });
    const body = new Uint8Array(await request.arrayBuffer());
    const exists = nodes.has(path);
    const changes = !["GET", "PROPFIND"].includes(request.method);
    if (changes && quirks.readOnly) return new Response(null, { status: 403 });
    if (!exists && !["PUT", "MKCOL"].includes(request.method)) return new Response(null, { status: 404 });
    if (changes && exists && conditionsFail(path, request.headers)) return new Response(null, { status: 412 });
    if (request.method === "PROPFIND") {
      const children = request.headers.get("depth") === "1" ? below(path).filter(key => parent(key) === path) : [];
      return new Response(`<?xml version="1.0"?><d:multistatus xmlns:d="DAV:">${[path, ...children].map(describe).join("")}</d:multistatus>`, { status: 207 });
    }
    if (request.method === "GET") {
      const etag = tag(path);
      const node = nodes.get(path);
      return node == null ? new Response("index") : new Response(node.content, {
        headers: { "content-length": String(node.content.length), ...(etag === undefined ? {} : { etag }) }
      });
    }
    if (request.method === "PUT") {
      if (quirks.foldersOnlyAtRoot && parent(path) === "") return new Response(null, { status: 409 });
      if ((request.headers.has("if-match") || request.headers.has("if")) && !exists && !quirks.ignoresConditions) return new Response(null, { status: 412 });
      if (nodes.get(path) === null) return new Response(null, { status: 405 });
      if (nodes.get(parent(path)) !== null) return new Response(null, { status: 409 });
      replace(path, body);
      const etag = tag(path);
      return new Response(null, { status: exists ? 204 : 201, headers: etag === undefined || quirks.silentWrites ? {} : { etag } });
    }
    if (request.method === "MKCOL") {
      if (exists) return new Response(null, { status: 405 });
      if (nodes.get(parent(path)) !== null) return new Response(null, { status: 409 });
      nodes.set(path, null);
      return new Response(null, { status: 201 });
    }
    const target = request.method === "MOVE" ? locate(request.headers.get("destination")!) : undefined;
    if (target !== undefined) {
      if (nodes.has(target) && request.headers.get("overwrite") === "F") return new Response(null, { status: 412 });
      if (nodes.get(parent(target)) !== null) return new Response(null, { status: 409 });
    }
    for (const key of [path, ...below(path)]) {
      if (target !== undefined) nodes.set(target + key.slice(path.length), nodes.get(key)!);
      nodes.delete(key);
    }
    return new Response(null, { status: 204 });
  };
  return {
    fetch: (input, init) => handle(new Request(input, init)),
    nodes,
    requests,
    replace: (path, text) => replace(path, new TextEncoder().encode(text))
  };
}

import { createHash, createHmac } from "node:crypto";

/** Ways compatible services deviate from Amazon S3. */
export interface S3ServerQuirks {
  /** Accepts every write whatever its conditions. */
  readonly ignoresConditions?: boolean;
  /** Answers conditional writes with `NotImplemented`. */
  readonly rejectsConditions?: boolean;
  /** Returns keys as they are although encoding was requested. */
  readonly plainKeys?: boolean;
  /** Hides the ETag header, like a browser does when the bucket does not expose it. */
  readonly hidesTag?: boolean;
  /** Refuses every change. */
  readonly readOnly?: boolean;
}

/** In-memory bucket reached through `fetch`. */
export interface S3Server {
  /** Fetch that reaches only this bucket. */
  readonly fetch: typeof fetch;
  /** Objects by key. */
  readonly objects: Map<string, Uint8Array<ArrayBuffer>>;
}

/** Credentials the server accepts. */
export const testCredentials = { accessKeyId: "TESTKEY", secretAccessKey: "test-secret" };

/**
 * @param value - Text to encode.
 * @returns RFC 3986 encoding as used in signatures.
 */
function encode(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/gu, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * Computes the signature independently of the library under test, from the published algorithm.
 *
 * @param request - Received request.
 * @returns Whether the request is signed with the test credentials.
 */
function isSigned(request: Request): boolean {
  const header = request.headers.get("authorization") ?? "";
  const match = /Credential=TESTKEY\/(\d{8})\/([^/]+)\/s3\/aws4_request, SignedHeaders=([^,]+), Signature=(\w+)/u.exec(header);
  if (match === null) return false;
  const [, date = "", region = "", names = "", signature] = match;
  const url = new URL(request.url);
  const query = [...url.searchParams].map(([name, value]) => `${encode(name)}=${encode(value)}`).sort().join("&");
  const headers = names.split(";").map(name => `${name}:${name === "host" ? url.host : request.headers.get(name)}\n`).join("");
  const path = decodeURIComponent(url.pathname).split("/").map(encode).join("/");
  const canonical = [request.method, path, query, headers, names, request.headers.get("x-amz-content-sha256")].join("\n");
  const digest = createHash("sha256").update(canonical).digest("hex");
  const text = ["AWS4-HMAC-SHA256", request.headers.get("x-amz-date"), `${date}/${region}/s3/aws4_request`, digest].join("\n");
  const hmac = (key: string | Buffer, value: string): Buffer => createHmac("sha256", key).update(value).digest();
  const key = ["s3", "aws4_request"].reduce((previous: Buffer, part) => hmac(previous, part), hmac(hmac(`AWS4${testCredentials.secretAccessKey}`, date), region));
  return hmac(key, text).toString("hex") === signature;
}

/**
 * Creates the bucket `docs` at `https://s3.test`, with pages of three entries.
 *
 * @param quirks - Deviations to simulate.
 * @returns The server.
 */
export function createS3Server(quirks: S3ServerQuirks = {}): S3Server {
  const objects: S3Server["objects"] = new Map();
  const root = "/docs/";
  const tag = (key: string): string => `"${createHash("md5").update(objects.get(key)!).digest("hex")}"`;
  const headers = (key: string): Record<string, string> => ({
    "content-length": String(objects.get(key)!.length), ...(quirks.hidesTag ? {} : { etag: tag(key) })
  });
  const fail = (status: number, code: string): Response => new Response(`<?xml version="1.0"?><Error><Code>${code}</Code></Error>`, { status });
  const escape = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const show = (key: string): string => quirks.plainKeys ? escape(key) : encode(key).replaceAll("%2F", "/").replaceAll("%20", "+");

  const list = (query: URLSearchParams): Response => {
    const [prefix, delimiter, after] = [query.get("prefix") ?? "", query.get("delimiter"), query.get("continuation-token")];
    const names = new Set([...objects.keys()].filter(key => key.startsWith(prefix)).map(key => {
      const end = delimiter === null ? -1 : key.indexOf("/", prefix.length);
      return end < 0 ? key : `${key.slice(0, end + 1)}\0`;
    }));
    const remaining = [...names].sort().filter(name => after === null || name > decodeURIComponent(after));
    const page = remaining.slice(0, Number(query.get("max-keys") ?? 3));
    const items = page.map(name => name.endsWith("\0")
      ? `<CommonPrefixes><Prefix>${show(name.slice(0, -1))}</Prefix></CommonPrefixes>`
      : `<Contents><Key>${show(name)}</Key><LastModified>2026-01-01T00:00:00.000Z</LastModified><ETag>${escape(tag(name))}</ETag><Size>${objects.get(name)!.length}</Size></Contents>`);
    const next = remaining.length > page.length ? `<NextContinuationToken>${encodeURIComponent(page.at(-1)!)}</NextContinuationToken>` : "";
    return new Response(`<?xml version="1.0"?><ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">${quirks.plainKeys ? "" : "<EncodingType>url</EncodingType>"}${items.join("")}${next}</ListBucketResult>`);
  };

  const handle = async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const body = new Uint8Array(await request.arrayBuffer());
    if (!isSigned(request)) return fail(403, "SignatureDoesNotMatch");
    if (!url.pathname.startsWith(root)) return fail(404, "NoSuchBucket");
    const key = decodeURIComponent(url.pathname.slice(root.length));
    const changes = request.method === "PUT" || request.method === "DELETE";
    if (changes && quirks.readOnly) return fail(403, "AccessDenied");
    if (key === "") return list(url.searchParams);
    if (request.method === "PUT") {
      const [match, none] = [request.headers.get("if-match"), request.headers.get("if-none-match")];
      if (quirks.rejectsConditions && (match ?? none) !== null) return fail(501, "NotImplemented");
      if (!quirks.ignoresConditions) {
        if (none === "*" && objects.has(key)) return fail(412, "PreconditionFailed");
        if (match !== null && !objects.has(key)) return fail(404, "NoSuchKey");
        if (match !== null && match !== tag(key)) return fail(412, "PreconditionFailed");
      }
      const source = request.headers.get("x-amz-copy-source");
      const copied = source === null ? body : objects.get(decodeURIComponent(source).slice(root.length));
      if (copied === undefined) return fail(404, "NoSuchKey");
      objects.set(key, copied);
      return new Response(source === null ? null : "<CopyObjectResult/>", { headers: source === null ? headers(key) : {} });
    }
    if (request.method === "DELETE") {
      objects.delete(key);
      return new Response(null, { status: 204 });
    }
    if (!objects.has(key)) return request.method === "HEAD" ? new Response(null, { status: 404 }) : fail(404, "NoSuchKey");
    return new Response(request.method === "HEAD" ? null : objects.get(key)!, { headers: headers(key) });
  };
  return { fetch: (input, init) => handle(new Request(input, init)), objects };
}

import { AwsV4Signer } from "aws4fetch";
import { StorageError, assertStoragePath, joinStoragePath } from "@quirekit/storage";
import type { StorageConnectRequest, StorageErrorCode } from "@quirekit/storage";
import { parseStorageXml, sendStorageRequest, xmlText } from "@quirekit/storage/http";
import type { S3Client, S3Request, S3StorageOptions } from "./types.js";

const reasonCodes: Readonly<Record<string, StorageErrorCode>> = {
  InvalidAccessKeyId: "unauthenticated", SignatureDoesNotMatch: "unauthenticated", ExpiredToken: "unauthenticated",
  InvalidToken: "unauthenticated", RequestTimeTooSkewed: "unauthenticated", AccessDenied: "forbidden",
  NoSuchBucket: "invalid-config", PermanentRedirect: "invalid-config", AuthorizationHeaderMalformed: "invalid-config",
  InvalidBucketName: "invalid-config", NotImplemented: "unsupported", EntityTooLarge: "too-large",
  SlowDown: "rate-limited", ServiceUnavailable: "rate-limited", QuotaExceeded: "quota-exceeded"
};

/**
 * Encodes a key for a URL path. Characters that S3 signs in encoded form are encoded here as well.
 *
 * @param key - Object key.
 * @returns Encoded key with `/` kept.
 */
function encodeKey(key: string): string {
  return encodeURIComponent(key).replaceAll("%2F", "/")
    .replace(/[!'()*]/gu, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * Builds the address of the bucket.
 *
 * @param values - Connection settings.
 * @returns Address ending with `/`.
 */
function bucketAddress(values: Readonly<Record<string, unknown>>): string {
  const bucket = String(values["bucket"]).trim();
  let endpoint: URL;
  try {
    endpoint = new URL(String(values["endpoint"]));
  } catch (cause) {
    throw new StorageError("invalid-config", "The service address is not a valid URL.", { cause });
  }
  if (!/^https?:$/u.test(endpoint.protocol) || endpoint.username !== "") throw new StorageError("invalid-config", "The service address must be a plain http or https URL.");
  if (!/^[\w.-]+$/u.test(bucket)) throw new StorageError("invalid-config", "The bucket name is not valid.");
  const base = endpoint.pathname.replace(/\/+$/u, "");
  return values["addressing"] === "host"
    ? `${endpoint.protocol}//${bucket}.${endpoint.host}${base}/`
    : `${endpoint.origin}${base}/${bucket}/`;
}

/**
 * Creates signed access to one bucket.
 *
 * @param request - Connection settings, secrets and network access.
 * @param options - Plugin options.
 * @returns S3 client.
 */
export function createS3Client(request: StorageConnectRequest, options: S3StorageOptions): S3Client {
  const { values } = request;
  const address = bucketAddress(values);
  const prefix = assertStoragePath(String(values["prefix"] ?? "").trim().replace(/^\/+|\/+$/gu, ""));
  const parseXml = options.parseXml ?? parseStorageXml;

  const sign = async ({ method, headers, body }: S3Request, url: string): Promise<{ readonly url: string; readonly headers: Headers }> => {
    const accessKeyId = String(values["accessKeyId"] ?? "").trim();
    // Without a key the bucket is public or a relay signs the request.
    if (accessKeyId === "") return { url, headers: new Headers(headers) };
    const secretAccessKey = await request.secret("secretAccessKey");
    if (!secretAccessKey) throw new StorageError("unauthenticated", "The secret access key is missing.");
    const sessionToken = await request.secret("sessionToken");
    const signed = await new AwsV4Signer({
      method, url, service: "s3", accessKeyId, secretAccessKey,
      region: String(values["region"] || "us-east-1").trim(),
      ...(headers === undefined ? {} : { headers: { ...headers } }),
      ...(body === undefined ? {} : { body }),
      ...(sessionToken ? { sessionToken } : {})
    }).sign();
    return { url: signed.url.href, headers: signed.headers };
  };

  return {
    parseXml,
    keyOf: path => joinStoragePath(prefix, path),
    pathOf: key => key.slice(prefix === "" ? 0 : prefix.length + 1).replace(/\/$/u, ""),
    copySource: key => encodeKey(`/${String(values["bucket"]).trim()}/${key}`),
    send: async item => {
      const query = new URLSearchParams(item.query).toString().replaceAll("+", "%20");
      const { url, headers } = await sign(item, `${address}${encodeKey(item.key)}${query === "" ? "" : `?${query}`}`);
      return sendStorageRequest(request.fetch, url, {
        method: item.method, headers,
        ...(item.body === undefined ? {} : { body: item.body }),
        ...(item.signal === undefined ? {} : { signal: item.signal })
      }, { path: item.path, changes: item.method === "PUT" || item.method === "DELETE" });
    },
    failure: async response => {
      const text = await response.text().catch(() => "");
      let reason: string | undefined;
      try {
        reason = text.includes("<Error") ? xmlText(parseXml(text).documentElement, "Code") : undefined;
      } catch {
        // Proxies may answer with HTML; the status is enough then.
      }
      const code = reason === undefined ? undefined : reasonCodes[reason];
      return { status: response.status, ...(reason === undefined ? {} : { reason }), ...(code === undefined ? {} : { code }) };
    }
  };
}

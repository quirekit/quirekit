import { StorageError } from "@quirekit/storage";
import type { StorageConnectRequest } from "@quirekit/storage";
import { sendStorageRequest, storageErrorFromResponse } from "@quirekit/storage/http";
import type { BaiduSession } from "../auth/session.js";
import { baiduError, tokenRefusals } from "./errors.js";
import type { BaiduErrorContext } from "./errors.js";

/** One call to the Netdisk. */
export interface BaiduCall extends BaiduErrorContext {
  /** HTTP method; defaults to GET. */
  readonly method?: "GET" | "POST";
  /** Form or multipart body. It is sent again after a token renewal, so it must be replayable. */
  readonly body?: URLSearchParams | FormData;
  /** Cancels the call. */
  readonly signal?: AbortSignal | undefined;
}

/** Answer fields shared by all endpoints. */
export interface BaiduAnswer {
  /** Zero on success. */
  readonly errno?: number;
  /** Used instead of `errno` by the upload endpoints. */
  readonly error_code?: number;
}

/** Sends calls with the access token and renews it once when the Netdisk refuses it. */
export interface BaiduClient {
  /**
   * @param url - Endpoint with its query, without the token.
   * @param call - Method, body and error context.
   * @returns The parsed answer, checked for errors.
   */
  json<T = object>(url: string, call: BaiduCall): Promise<T & BaiduAnswer>;
  /**
   * @param url - Download address from the file metadata.
   * @param call - Error context.
   * @returns The successful response with the content.
   */
  download(url: string, call: BaiduCall): Promise<Response>;
}

/**
 * @param request - Connect request with network access.
 * @param session - Token owner.
 * @returns The client.
 */
export function createBaiduClient(request: StorageConnectRequest, session: BaiduSession): BaiduClient {
  const send = async (url: string, call: BaiduCall, token: string): Promise<Response> => {
    // Appended as is: download addresses are signed, and re-encoding their query breaks the signature.
    const address = `${url}${url.includes("?") ? "&" : "?"}access_token=${encodeURIComponent(token)}`;
    return sendStorageRequest(request.fetch, address, {
      method: call.method ?? "GET", ...(call.body === undefined ? {} : { body: call.body }), ...(call.signal ? { signal: call.signal } : {})
    }, call);
  };
  // Phase 1: answers carry their own error numbers, often with status 200, so read them before the status.
  const parse = async (response: Response, call: BaiduCall): Promise<BaiduAnswer & Record<string, unknown>> => {
    const text = await response.text().catch(() => "");
    try {
      return text === "" ? {} : JSON.parse(text) as BaiduAnswer & Record<string, unknown>;
    } catch {
      throw response.ok ? new StorageError("unexpected", "Baidu Netdisk answered with something other than JSON.", { path: call.path })
        : storageErrorFromResponse(response, call);
    }
  };
  const errnoOf = (answer: BaiduAnswer): number => Number(answer.errno ?? answer.error_code ?? 0);
  return {
    json: async <T = object>(url: string, call: BaiduCall): Promise<T & BaiduAnswer> => {
      // Phase 2: a refused token is renewed once; the second refusal ends the connection.
      let response = await send(url, call, await session.token());
      let answer = await parse(response, call);
      if (tokenRefusals.has(errnoOf(answer))) {
        response = await send(url, call, await session.renew());
        answer = await parse(response, call);
      }
      if (errnoOf(answer) !== 0) throw baiduError(errnoOf(answer), call);
      if (!response.ok) throw storageErrorFromResponse(response, call);
      return answer as T & BaiduAnswer;
    },
    download: async (url, call) => {
      let response = await send(url, call, await session.token());
      if (response.ok) return response;
      let errno = errnoOf(await parse(response, call));
      if (tokenRefusals.has(errno)) {
        response = await send(url, call, await session.renew());
        if (response.ok) return response;
        errno = errnoOf(await parse(response, call));
      }
      throw errno === 0 ? storageErrorFromResponse(response, call) : baiduError(errno, call);
    }
  };
}

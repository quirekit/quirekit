/** Non-secret transport selector. Only the extension can authorize a page. */
export const connectMarker = "quirekit-connect:page";

/**
 * @param base - Open WebUI API root.
 * @returns Transport for model discovery and streaming chat.
 */
export function connectFetch(base: string): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init);
    const chat = request.url === base + "/chat/completions" && request.method === "POST";
    if (!chat && !(request.url === base + "/models" && request.method === "GET")) throw new Error("Unsupported request");
    const body = chat ? await request.text() : null;
    request.signal.throwIfAborted();
    return new Promise<Response>((resolve, reject) => {
      const { port1, port2 } = new MessageChannel();
      let stream: ReadableStreamDefaultController<Uint8Array> | undefined;
      const timer = setTimeout(() => fail(new Error("QuireKit Connect unavailable")), 15000);
      const abort = () => fail(request.signal.reason);
      const close = () => {
        clearTimeout(timer);
        request.signal.removeEventListener("abort", abort);
        port1.postMessage("close");
        port1.close();
      };
      const fail = (error: unknown) => {
        stream?.error(error);
        reject(error);
        close();
      };
      request.signal.addEventListener("abort", abort);
      const encoder = new TextEncoder();
      port1.onmessage = ({ data }) => {
        if (data.error) return fail(new Error("QuireKit Connect disconnected"));
        if (data.status) {
          clearTimeout(timer);
          const readable = new ReadableStream<Uint8Array>({ start(controller) { stream = controller; }, cancel: close });
          resolve(new Response(readable, { status: data.status, headers: { "Content-Type": data.type } }));
        } else if (data.done) {
          stream?.close();
          close();
        } else if (typeof data.chunk === "string") stream?.enqueue(encoder.encode(data.chunk));
      };
      window.postMessage({ channel: "quire-connect", base, operation: chat ? "chat" : "models", body }, location.origin, [port2]);
    });
  };
}

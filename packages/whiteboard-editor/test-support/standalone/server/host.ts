import { createReadStream, readdirSync, readFileSync } from "node:fs";
import { createServer, type RequestListener } from "node:http";
import { createServer as createSecureServer } from "node:https";
import { extname, join } from "node:path";
import { relay } from "./relay";

const root = join(__dirname, "site");
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".wasm": "application/wasm",
  ".mjs": "text/javascript",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf"
};
// Only built client files are addressable. A request string is never used as a filesystem path.
const assets = new Map<string, string>();
for (const directory of ["", "assets"]) {
  for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
    if (!entry.isFile() || !types[extname(entry.name)]) continue;
    const path = join(root, directory, entry.name);
    assets.set((directory ? "/assets/" : "/") + entry.name, path);
  }
}

/** Serve the immutable client and revalidate its entry points on online visits.
 * @param request - Public HTTP request. @param response - Response for the matched static file.
 */
const serve: RequestListener = (request, response) => {
  const route = request.url?.split("?")[0];
  const file = assets.get(route === "/" ? "/index.html" : route ?? "");
  if (!file || (request.method !== "GET" && request.method !== "HEAD")) {
    response.writeHead(file ? 405 : 404).end();
    return;
  }
  response.writeHead(200, {
    "content-type": types[extname(file)]!,
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "cache-control": route?.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache"
  });
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  const stream = createReadStream(file);
  stream.on("error", () => response.destroy());
  response.on("close", () => stream.destroy());
  stream.pipe(response);
};

const host = process.env.QK_BOARD_HOST || "127.0.0.1";
const port = Number(process.env.QK_BOARD_PORT ?? "8997");
const { QK_BOARD_TLS_CERT: cert, QK_BOARD_TLS_KEY: key } = process.env;
if (!!cert !== !!key) throw new Error("Set both QK_BOARD_TLS_CERT and QK_BOARD_TLS_KEY.");
const server = cert && key
  ? createSecureServer({ cert: readFileSync(cert), key: readFileSync(key) }, serve)
  : createServer(serve);
server.on("upgrade", (request, socket) => {
  if (request.url !== "/board-room") socket.destroy();
});
relay(server);
server.listen(port, host, () => {
  const address = server.address();
  if (address && typeof address === "object") {
    const name = host.includes(":") ? "[" + host + "]" : host;
    console.log("QuireKit " + (cert ? "https" : "http") + "://" + name + ":" + address.port + "/");
  }
});

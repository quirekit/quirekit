const download = /^(?:Failed to fetch dynamically imported module: |error loading dynamically imported module: )(https?:\/\/\S+)$/u;
const webkitDownload = "Importing a module script failed.";

/** @param error - Native module rejection.
 * @returns Whether the browser reported a failed module download rather than a module evaluation error. */
export function isQuireAiImportFailure(error: unknown): error is TypeError {
  return error instanceof TypeError && (error.message === webkitDownload || download.test(error.message));
}

/** @param href - URL reported by the browser or preloaded by the application.
 * @param name - Exact application entry stem.
 * @param owner - Trusted module URL.
 * @returns A same-directory hashed chunk without query parameters or credentials. */
function localChunk(href: string, name: string, owner: URL): URL | undefined {
  if (!URL.canParse(href)) return;
  const url = new URL(href);
  if (url.protocol !== owner.protocol) return;
  if (url.username || url.password || url.search || new URL(".", url).href !== new URL(".", owner).href) return;
  if (url.hash && !/^#quirekit-retry-\d+$/u.test(url.hash)) return;
  const file = url.pathname.split("/").at(-1)!;
  if (file.startsWith(name + "-") && /^[\w-]{8,}\.m?js$/u.test(file.slice(name.length + 1))) return url;
}

/** @param name - Trusted entry stem, never derived from the exception.
 * @param owner - Trusted directory containing the host's split modules.
 * @returns Only an unambiguous preload of the exact adjacent entry on WebKit. */
function preloadedChunk(name: string, owner: URL): URL | undefined {
  if (typeof document === "undefined") return;
  let entry: URL | undefined;
  for (const link of document.head.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"][as="script"]')) {
    const chunk = localChunk(link.href, name, owner);
    if (!chunk) continue;
    if (entry && chunk.href !== entry.href) return;
    entry = chunk;
  }
  return entry;
}

/**
 * Accept only the adjacent, application-owned entry that failed to download.
 * @param error - Rejection from a static dynamic import.
 * @param name - Trusted entry stem supplied by the application.
 * @param base - Importing module URL.
 * @param sibling - Whether the caller declares a unique adjacent entry in both source and built output.
 * @returns The exact source entry or a matching local build chunk.
 */
export function quireAiFailedChunk(error: unknown, name: string, base: string, sibling = false): URL | undefined {
  if (!isQuireAiImportFailure(error) || !/^[\w-]+$/u.test(name) || !URL.canParse(".", base)) return;
  const owner = new URL(base);
  if (!/^https?:$/u.test(owner.protocol) || owner.username || owner.password) return;
  const source = sibling && /\.tsx?$/u.test(owner.pathname) ? new URL(name + ".ts", owner) : undefined;
  // WebKit omits the URL. Only the known sibling or its unique build preload can identify the target.
  if (error.message === webkitDownload) return sibling ? source ?? preloadedChunk(name, owner) : undefined;
  const href = download.exec(error.message)?.[1];
  if (!href) return;
  if (!source) return localChunk(href, name, owner);
  return href.replace(/#quirekit-retry-\d+$/u, "") === source.href ? source : undefined;
}

/**
 * Share the cold request between intent and opening, without caching a failure.
 * @param name - Trusted chunk stem.
 * @param load - Static import kept visible to the consuming bundler.
 * @param base - Importing module URL, which owns the chunk directory.
 * @param sibling - Whether the unbundled source is an adjacent TypeScript entry.
 * @returns A lazy import that can recover in place after a network failure.
 */
export function createQuireAiImport<T>(name: string, load: () => Promise<T>, base: string, sibling = false) {
  let retry: URL | undefined;
  let attempt = 0;
  let pending: Promise<T> | undefined;
  /** @returns The original import or the same local entry with a fresh module key. */
  async function request(): Promise<T> {
    if (!retry) return load();
    return import(/* @vite-ignore */ retry.href);
  }
  return () => pending ??= request().catch((error: unknown) => {
    pending = undefined;
    retry = quireAiFailedChunk(error, name, base, sibling);
    // WebKit's preload cache shares failures across fragments. A fresh resource
    // key is needed there. Otherwise change only the browser's module key.
    if (retry) {
      const key = String(++attempt);
      if (error instanceof TypeError && error.message === webkitDownload && !retry.pathname.endsWith(".ts")) {
        retry.searchParams.set("quirekit-retry", key);
      } else retry.hash = "quirekit-retry-" + key;
    }
    throw error;
  });
}

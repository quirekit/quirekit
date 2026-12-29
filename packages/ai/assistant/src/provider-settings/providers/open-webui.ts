/**
 * @param address - Server root or API base supplied by the user.
 * @param extension - Allow private HTTP origins only with the extension.
 * @returns API base, or an empty string for unsafe addresses.
 */
export function openWebUiApi(address: string, extension = false): string {
  const value = address.trim();
  if (!value || /[?#@\\\s]/.test(value) || value.startsWith("/")) return "";
  try {
    const url = new URL(value.includes("://") ? value : "https://" + value);
    if (extension && !["/", "/api", "/api/"].includes(url.pathname)) return "";
    const internal = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname) && /^\d+(\.\d+){3}$/.test(url.hostname);
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    if (url.protocol !== "https:" && !(extension && url.protocol === "http:" && (internal || local))) return "";
    const base = url.href.replace(/\/+$/, "");
    return base.endsWith("/api") ? base : base + "/api";
  } catch { return ""; }
}

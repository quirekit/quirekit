/**
 * Sends the plugin's requests to the relay of `@quirekit/storage-baidu/server` instead of to Baidu, which
 * refuses requests from web pages. `https://pan.baidu.com/rest/...` becomes `<relay>/pan.baidu.com/rest/...`.
 *
 * @param relay - Address where the relay is mounted, such as `/api/baidu`.
 * @param send - Fetch used to reach the relay.
 * @returns Fetch to hand to the plugin, for example through `fetchFor` of `createStorage`.
 */
export function baiduRelayFetch(relay: string, send: typeof fetch = (input, init) => fetch(input, init)): typeof fetch {
  const mount = relay.replace(/\/+$/u, "");
  return (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    return send(`${mount}/${url.host}${url.pathname}${url.search}`, { ...init, credentials: "same-origin" });
  };
}

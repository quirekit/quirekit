import { exchangeOpenRouterCode, openRouterSignInUrl, QuireAiSignInError, readOpenRouterCallback } from "./flow";
import { pkceChallenge, randomUrlToken } from "./pkce";

/** How long the sign-in window may stay open, matching the code's validity. */
const signInTimeoutMs = 10 * 60_000;

/**
 * Signs in through a popup: it opens OpenRouter's page, comes back to this page with a code, and the code becomes a key.
 * The popup opens before any waiting, so the browser treats it as the click's own window.
 * @param ownerDocument - Document of the settings dialog.
 * @param fetchImpl - Fetch implementation for the key exchange.
 * @returns The issued key.
 */
export async function signInWithOpenRouter(ownerDocument: Document, fetchImpl?: typeof fetch): Promise<string> {
  const view = ownerDocument.defaultView;
  const popup = view?.open("", "quirekit-openrouter-sign-in", "popup,width=520,height=720");
  if (!view || !popup) throw new QuireAiSignInError("浏览器拦截了登录窗口，请允许弹出窗口后重试。");
  try {
    const verifier = randomUrlToken(32);
    const state = randomUrlToken(16);
    const callbackUrl = `${view.location.origin}${view.location.pathname}`;
    popup.location.href = openRouterSignInUrl(callbackUrl, await pkceChallenge(verifier), state);
    const returned = await waitForReturn(view, popup);
    const code = readOpenRouterCallback(returned, state);
    return await exchangeOpenRouterCode(code, verifier, fetchImpl);
  } finally {
    popup.close();
  }
}

/**
 * @param view - This page's window.
 * @param popup - Sign-in window.
 * @returns The address the popup came back to on this page's origin.
 */
function waitForReturn(view: Window, popup: Window): Promise<string> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const timer = view.setInterval(() => {
      if (popup.closed) { view.clearInterval(timer); reject(new QuireAiSignInError("登录窗口已关闭，没有完成登录。")); return; }
      if (Date.now() - started > signInTimeoutMs) { view.clearInterval(timer); reject(new QuireAiSignInError("登录超时，请重新登录。")); return; }
      // While the popup shows OpenRouter, reading its address throws; it becomes readable once it returns to this origin.
      let href: string | undefined;
      try { href = popup.location.href; } catch { return; }
      if (href && href !== "about:blank" && new URL(href).origin === view.location.origin) { view.clearInterval(timer); resolve(href); }
    }, 400);
  });
}

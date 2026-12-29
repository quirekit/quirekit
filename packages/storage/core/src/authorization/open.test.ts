import { describe, expect, it } from "vitest";
import { storageAuthorizationCallbackPage, storageAuthorizationChannel } from "./channel.js";
import { openStorageAuthorization } from "./open.js";

const redirectUri = "https://app.test/oauth/callback";

/**
 * Sends an answer the way the callback page does.
 *
 * @param url - Address of the callback page.
 */
function answer(url: string): void {
  const channel = new BroadcastChannel(storageAuthorizationChannel);
  channel.postMessage({ url });
  channel.close();
}

/**
 * Creates a stand-in for the popup.
 *
 * @returns The window and the addresses it was opened with.
 */
function fakeWindow(): { readonly window: { closed: boolean; close(): void }; readonly opened: string[] } {
  const opened: string[] = [];
  const window = { closed: false, close() { window.closed = true; } };
  return { window, opened };
}

describe("openStorageAuthorization", () => {
  it("returns the answer that carries the state at the callback address", async () => {
    const { window, opened } = fakeWindow();
    const waiting = openStorageAuthorization({
      url: "https://auth.test/authorize", redirectUri, state: "s1",
      open: url => { opened.push(url); return window; }
    });
    answer("https://other.test/oauth/callback?code=stolen&state=s1");
    answer(`${redirectUri}?code=old&state=s0`);
    answer(`${redirectUri}?code=right&state=s1`);
    const result = await waiting;
    expect(result.get("code")).toBe("right");
    expect(opened).toEqual(["https://auth.test/authorize"]);
    expect(window.closed).toBe(true);
  });

  it("reports a refusal, a blocked popup and a closed window as unauthenticated", async () => {
    const refused = openStorageAuthorization({ url: "https://auth.test", redirectUri, state: "s", open: () => fakeWindow().window });
    answer(`${redirectUri}?errno=20030&state=s`);
    await expect(refused).rejects.toMatchObject({ code: "unauthenticated" });

    await expect(openStorageAuthorization({ url: "https://auth.test", redirectUri, state: "s", open: () => null }))
      .rejects.toMatchObject({ code: "unauthenticated" });

    const { window } = fakeWindow();
    const closed = openStorageAuthorization({ url: "https://auth.test", redirectUri, state: "s", open: () => window });
    window.closed = true;
    await expect(closed).rejects.toMatchObject({ code: "unauthenticated" });
  });

  it("stops when cancelled", async () => {
    const abort = new AbortController();
    const waiting = openStorageAuthorization({ url: "https://auth.test", redirectUri, state: "s", open: () => fakeWindow().window, signal: abort.signal });
    abort.abort();
    await expect(waiting).rejects.toMatchObject({ code: "aborted" });
  });
});

describe("storageAuthorizationCallbackPage", () => {
  it("sends its own address on the shared channel and escapes the text", () => {
    const page = storageAuthorizationCallbackPage("<done>");
    expect(page).toContain(JSON.stringify(storageAuthorizationChannel));
    expect(page).toContain("&#60;done&#62;");
    expect(page).not.toContain("<done>");
  });
});

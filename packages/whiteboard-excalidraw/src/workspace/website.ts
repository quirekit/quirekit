import { createElement as h, Fragment, useState } from "react";
import { whiteboardWebAddress, type WhiteboardWebAddress } from "@quirekit/whiteboard";
import type { WebsiteProps } from "./types";

/**
 * Keeps loaded content inside one activation. Selection changes, a new URL or a stricter host policy unmount it.
 * @param props - Active, explicitly permitted card.
 * @returns User-controlled remote preview with an independent exit even for blocked sites.
 */
function Preview(props: { url: WhiteboardWebAddress; english: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const { url, english } = props;
  if (loaded) return h(Fragment, null,
    h("div", { className: "qk-board-web__bar" },
      h("span", null, url.host),
      h("a", { href: url.href, target: "_blank", rel: "noopener noreferrer" }, english ? "Open in browser" : "浏览器打开"),
      h("button", { type: "button", onClick: () => setLoaded(false) }, english ? "Close" : "关闭")),
    h("iframe", { title: url.host, src: url.href, sandbox: "allow-scripts", referrerPolicy: "no-referrer" }));
  return h(Fragment, null,
    h("strong", null, url.host),
    h("button", { type: "button", className: "qk-board-primary", onClick: () => setLoaded(true) }, english ? "Load website" : "加载网页"),
    h("small", null, english ? "Only load sites you trust." : "仅加载你信任的网站"));
}

/**
 * @param props - Current viewport activation and host policy.
 * @returns A non-null renderer even for revoked or invalid links. Null would invoke the native iframe.
 */
export function Website({ element, active, origins, english }: WebsiteProps) {
  const url = whiteboardWebAddress(element.link);
  const allowed = url?.protocol === "https:" && (!origins || origins.includes(url.origin));
  const hint = allowed ? (english ? "Click the center to preview" : "点击中央预览网页") : (english ? "Link only" : "仅显示链接");
  return h("div", { className: "qk-board-web", dir: "auto" }, active && allowed
    ? h(Preview, { key: url.href, url, english })
    : h(Fragment, null,
      h("strong", null, url?.host ?? (english ? "Website" : "网页")),
      url && url.pathname !== "/" && h("span", null, url.pathname),
      h("small", null, hint)));
}

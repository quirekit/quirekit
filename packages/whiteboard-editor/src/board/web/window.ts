import type { Item } from "../model/types";
import type { Board } from "../session";
import type { WhiteboardControl } from "../types";
import { button, node } from "../ui/dom";
import { glyph } from "../ui/glyphs";
import { windowLights } from "./lights";

/**
 * @param board - Workspace that owns the frame. @param id - Stable outlet identity.
 * @param url - Validated website or a blank card. @param allowed - Exact-origin and editing permission.
 * @returns A persistent preview. Changing its position never navigates the browsing context.
 */
export function webWindow(board: Board, id: string, url: Pick<URL, "host" | "href"> | undefined, allowed: boolean) {
  const t = board.t.bind(board),
    outlet = `web:${id}` as const;
  const box = node(board, "div", "qk-board-web");
  const title = node(board, "strong", "", url?.host ?? t("网页", "Website"));
  const bar = node(board, "div", "qk-board-web-bar");
  const body = node(board, "div", "qk-board-web-body");
  const open = node(board, "a");
  if (url) {
    open.href = url.href;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.title = t("浏览器打开", "Open in browser");
    open.setAttribute("aria-label", open.title);
    open.innerHTML = glyph("externalLink") ?? glyph("arrowUpRight") ?? "↗";
  }
  const initial = url?.host === "quirekit.com" || url?.host === "www.quirekit.com";
  let reading = initial,
    expanded = false,
    active = false;
  let frame: HTMLIFrameElement | undefined;
  let layoutWidth = 0,
    layoutHeight = 0;
  const lights = windowLights(
    board,
    t("关闭预览", "Close preview"),
    t("暂停预览", "Pause preview"),
    () => idle(false),
    () => idle(true),
    () => maximize(!expanded)
  );
  const modes = node(board, "div", "qk-board-slot qk-board-web-modes");
  const hint = node(board, "span", "qk-board-web-hint");
  const notice = node(board, "small", "", t("仅加载你信任的网站", "Only load sites you trust."));
  const art = node(board, "div", "qk-board-slot qk-board-web-art");
  let load: HTMLElement;
  bar.append(lights.group, title, modes, open);
  box.append(bar, body);
  board.root.append(box);

  /** @param value - Use the whole board without moving or reloading the frame. */
  function maximize(value: boolean): void {
    expanded = value;
    box.toggleAttribute("data-expanded", value);
    lights.update(value);
    if (active || frame) board.draw();
    if (frame) lights.green.focus({ preventScroll: true });
  }
  box.onkeydown = event => {
    if (event.key === "Escape" && expanded) {
      event.stopPropagation();
      maximize(false);
    }
  };

  /** @param paused - Keep the selected mode for the next explicit activation. */
  function idle(paused: boolean): void {
    const loaded = !!frame;
    frame = undefined;
    if (expanded) maximize(false);
    if (!paused) reading = initial;
    delete box.dataset.loaded;
    lights.group.hidden = modes.hidden = true;
    hint.textContent = !url
      ? t("双击设置网址", "Double click to add a URL")
      : !allowed
      ? t("仅显示链接", "Link only")
      : paused
      ? t("预览已暂停", "Preview paused")
      : t("点击预览网页", "Click to preview");
    const label = paused ? t("继续预览", "Resume preview") : t("加载网页", "Load website");
    const controls: WhiteboardControl[] = [{ kind: "illustration", target: art, label: t("网页预览", "Web preview") }];
    load = node(board, "div", "qk-board-slot qk-board-web-load");
    if (board.options.onControls) {
      if (allowed && url) controls.push({ kind: "action", primary: true, label, target: load, icon: "globe", execute: activate });
      board.options.onControls(outlet, controls);
    } else {
      art.innerHTML = glyph("globe") ?? "";
      load = button(board, label, "globe", activate, true);
    }
    body.replaceChildren(art, hint);
    if (allowed && url) body.append(load, notice);
    if (active) board.root.focus({ preventScroll: true });
    if (loaded) board.draw();
  }
  /** Only direct actions load a URL. Scripts and origin privileges remain mutually exclusive. */
  function activate(): void {
    if (!allowed || (!active && !frame) || !url || !box.isConnected || board.readOnly) return;
    const compact = !frame && (box.clientWidth < 270 || box.clientHeight < 134);
    frame = node(board, "iframe");
    frame.title = url.host;
    frame.sandbox.add(reading ? "allow-same-origin" : "allow-scripts");
    frame.referrerPolicy = "no-referrer";
    frame.src = url.href;
    const label = t("网页模式", "Website mode");
    const items = [
      { value: "read", label: t("阅读", "Read") },
      { value: "interact", label: t("交互", "Interact") }
    ];
    const value = reading ? "read" : "interact";
    /** @param mode - Mode the user chose, never a one-shot navigation action. */
    function commit(mode: string | null): void {
      if (!frame || !mode || mode === (reading ? "read" : "interact")) return;
      reading = mode === "read";
      activate();
    }
    if (board.options.onControls) board.options.onControls(outlet, [{ kind: "modes", target: modes, items, value, label, commit }]);
    else {
      const select = node(board, "select");
      select.setAttribute("aria-label", label);
      for (const item of items) select.append(new Option(item.label, item.value));
      select.value = value;
      select.onchange = () => commit(select.value);
      modes.replaceChildren(select);
    }
    lights.group.hidden = modes.hidden = false;
    box.dataset.loaded = "";
    body.replaceChildren(frame);
    if (compact) maximize(true);
    else board.draw();
  }
  idle(false);
  return {
    /** @param item - Current scene geometry. @param selected - Whether the website can receive input. */
    project(item: Item, selected: boolean) {
      active = selected;
      if (board.tool !== "selection" && expanded) maximize(false);
      const { x, y, k } = board.camera;
      const width = expanded ? board.root.clientWidth : item.width * k;
      const height = expanded ? board.root.clientHeight : item.height * k;
      const head = Math.min(height, frame ? 40 : Math.max(18, Math.min(34, height * 0.23)));
      box.toggleAttribute("data-active", active || expanded);
      open.hidden = !url || !(active || expanded || frame);
      hint.hidden = active && allowed;
      load.hidden = notice.hidden = !active;
      Object.assign(box.style, {
        opacity: board.erasing?.has(item.id) ? "0.22" : "1",
        left: expanded ? "0" : x + item.x * k + "px",
        top: expanded ? "0" : y + item.y * k + "px",
        width: width + "px",
        height: height + "px",
        transform: expanded ? "none" : "rotate(" + Number(item.angle ?? 0) + "rad)"
      });
      bar.style.height = head + "px";
      if (!frame) return;
      frame.tabIndex = active || expanded ? 0 : -1;
      // Freeze browser layout during drag; only the composited presentation follows each sample.
      const available = Math.max(1, height - head);
      if (!board.dragging || !layoutWidth) {
        layoutWidth = expanded ? Math.max(1, width) : Math.max(640, item.width);
        layoutHeight = expanded ? available : Math.max(180, (available * layoutWidth) / Math.max(1, width));
        frame.style.width = layoutWidth + "px";
        frame.style.height = layoutHeight + "px";
      }
      frame.style.transform = "scale(" + width / layoutWidth + ")";
    },
    /** Release permissions when the page or address changes. */
    dispose() {
      board.options.onControls?.(outlet, []);
      box.remove();
    }
  };
}

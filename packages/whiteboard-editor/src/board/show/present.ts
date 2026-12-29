import { area } from "../model/geometry";
import { orderedRegions } from "../model/regions";
import { drawCard } from "../render/regions";
import { imagesFor } from "../render/snapshot";
import type { Board } from "../session";
import type { WhiteboardControl } from "../types";
import { node, iconControl } from "../ui/dom";
import { pointer } from "./laser";

/** @param board - Live editing surface, retained unchanged behind the presentation. */
export function present(board: Board): void {
  if (board.composing || board.dragging || board.lifetime.signal.aborted || board.root.querySelector(".qk-board-show")) return;
  board.editing?.blur();
  board.closePanel();
  const t = board.t.bind(board);
  const slides = board.book.state.pages.flatMap((page) => {
    const regions = orderedRegions(page.scene.elements);
    if (regions.length) return regions.map((region) => ({ page, box: region, angle: Number(region.angle ?? 0) }));
    const b = area(page.scene.elements);
    const box = { x: b.x - 24, y: b.y - 24, width: b.width + 48, height: b.height + 48 };
    return [{ page, box, angle: 0 }];
  });
  let index = Math.max(
    0,
    slides.findIndex((s) => s.page === board.book.current)
  );
  const stage = node(board, "dialog", "qk-board-show");
  stage.setAttribute("aria-label", t("演示", "Presentation"));
  const picture = node(board, "canvas"),
    trail = node(board, "canvas", "qk-board-show-pointer");
  const bar = node(board, "div", "qk-board-show-bar");
  const count = node(board, "span");
  count.ariaLive = "polite";
  const controls: WhiteboardControl[] = [];
  const prev = iconControl(board, controls, t("上一张", "Previous slide"), "chevronLeft", () => move(-1));
  const next = iconControl(board, controls, t("下一张", "Next slide"), "chevronRight", () => move(1));
  const exit = iconControl(board, controls, t("退出演示", "Exit presentation"), "close", close);
  bar.append(prev, count, next, exit);
  stage.append(picture, trail, bar);
  board.root.append(stage);
  const clear = pointer(board, trail, move);
  const observer = new ResizeObserver(render);
  let resources: ReturnType<typeof imagesFor> | undefined, current: typeof board.scene | undefined;
  /** Redraw from the fixed source in slide coordinates. Only the current page owns image decoders. */
  function render(): void {
    if (!stage.open) return;
    const { page, box, angle } = slides[index]!;
    const w = stage.clientWidth,
      h = Math.max(1, stage.clientHeight - bar.offsetHeight - 24);
    const scale = Math.min(w / box.width, h / box.height);
    const ratio = Math.min(2, board.win.devicePixelRatio, 4096 / Math.max(w, h));
    if (page.scene !== current) {
      current = page.scene;
      const loaded = imagesFor(board.owner, current);
      resources = loaded;
      void Promise.allSettled([...loaded.values()].map((image) => image.decode())).then((result) => {
        if (resources === loaded && result.length && stage.open) render();
      });
    }
    count.textContent = index + 1 + " / " + slides.length;
    for (const [slot, disabled] of [
      [prev, index === 0],
      [next, index === slides.length - 1]
    ] as const) {
      const button = slot instanceof HTMLButtonElement ? slot : slot.querySelector("button");
      if (button) button.disabled = disabled;
    }
    clear();
    trail.width = Math.max(1, Math.round(w * ratio));
    trail.height = Math.max(1, Math.round(stage.clientHeight * ratio));
    trail.getContext("2d")!.scale(ratio, ratio);
    picture.style.width = box.width * scale + "px";
    picture.style.height = box.height * scale + "px";
    picture.width = Math.max(1, Math.round(box.width * scale * ratio));
    picture.height = Math.max(1, Math.round(box.height * scale * ratio));
    drawCard(picture, page.scene, resources!, box, angle, board.registry.addInkRenderers);
  }
  /** @param step - Relative navigation within the captured deck. */
  function move(step: number): void {
    if (!slides[index + step]) return;
    index += step;
    render();
  }
  /** Release native modal state and give the editor keyboard ownership back. */
  function close(): void {
    observer.disconnect();
    clear();
    resources = undefined;
    board.lifetime.signal.removeEventListener("abort", close);
    board.options.onControls?.("show", []);
    stage.close();
    stage.remove();
    if (!board.lifetime.signal.aborted) board.root.focus({ preventScroll: true });
  }
  stage.oncancel = (event) => {
    event.preventDefault();
    close();
  };
  stage.onkeydown = (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "PageUp") move(-1);
    else if (event.key === "ArrowRight" || event.key === "PageDown" || (event.key === " " && event.target === stage)) move(1);
    else return;
    event.preventDefault();
  };
  board.lifetime.signal.addEventListener("abort", close, { once: true });
  board.options.onControls?.("show", controls);
  stage.showModal();
  observer.observe(stage);
  board.win.requestAnimationFrame(render);
}

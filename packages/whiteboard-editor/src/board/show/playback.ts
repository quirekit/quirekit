import { whiteboardPlayback } from "@quirekit/whiteboard";
import { area } from "../model/geometry";
import { drawCard } from "../render/regions";
import { imagesFor } from "../render/snapshot";
import type { Board } from "../session";
import { button, node } from "../ui/dom";
import { glyph } from "../ui/glyphs";

/**
 * @param ms - Elapsed milliseconds in the shortened timeline.
 * @returns Minutes and seconds, with tenths for short strokes.
 */
function stamp(ms: number): string {
  return Math.floor(ms / 60000) + ":" + (Math.floor(ms / 100) % 600 / 10).toFixed(1).padStart(4, "0");
}

/**
 * @param board - Editing remains on the original page while a native dialog owns input.
 */
export function replayInk(board: Board): void {
  if (board.composing || board.dragging || board.lifetime.signal.aborted || board.root.querySelector(".qk-board-show")) return;
  board.editing?.blur();
  board.closePanel();
  const t = board.t.bind(board), scene = board.scene;
  const movie = whiteboardPlayback(scene.elements);
  const duration = movie.durationMs;
  if (!duration) {
    board.warn(t("本页还没有书写记录。用画笔写几笔就能回放。", "No recorded strokes on this page yet. Draw with a pen to start."));
    return;
  }

  const bounds = area(scene.elements.filter(item => !item.isDeleted));
  const box = { x: bounds.x - 24, y: bounds.y - 24, width: bounds.width + 48, height: bounds.height + 48 };
  const images = imagesFor(board.owner, scene);
  const stage = node(board, "dialog", "qk-board-show qk-board-replay");
  stage.setAttribute("aria-label", t("笔迹回放", "Replay strokes"));
  const picture = node(board, "canvas");
  const bar = node(board, "div", "qk-board-show-bar");
  const slider = node(board, "input");
  slider.type = "range";
  slider.min = "0";
  slider.max = String(duration);
  slider.step = "1";
  slider.setAttribute("aria-label", t("回放进度", "Playback position"));
  const time = node(board, "span");
  const toggle = button(board, t("暂停", "Pause"), "pause", switchPlay);
  const rate = button(board, "1×", "", changeSpeed);
  const exit = button(board, t("退出回放", "Exit playback"), "close", close);
  bar.append(toggle, slider, time, rate, exit);
  stage.append(picture, bar);
  board.root.append(stage);

  let ms = 0, speed = 1, playing = true, tick = 0, last = 0;
  const observer = new ResizeObserver(resize);

  /** Keep final page bounds fixed while the partial ink changes. */
  function resize(): void {
    if (!stage.open) return;
    const w = stage.clientWidth, h = Math.max(1, stage.clientHeight - bar.offsetHeight - 32);
    const scale = Math.min(w / box.width, h / box.height);
    const ratio = Math.min(2, board.win.devicePixelRatio, 4096 / Math.max(w, h));
    picture.style.width = box.width * scale + "px";
    picture.style.height = box.height * scale + "px";
    picture.width = Math.max(1, Math.round(box.width * scale * ratio));
    picture.height = Math.max(1, Math.round(box.height * scale * ratio));
    render();
  }

  /** Clear the previous card transform before drawing the new scene projection. */
  function render(): void {
    if (!stage.open) return;
    slider.value = String(Math.round(ms));
    time.textContent = stamp(ms) + " / " + stamp(duration);
    slider.setAttribute("aria-valuetext", time.textContent);
    const ctx = picture.getContext("2d")!;
    ctx.save();
    ctx.clearRect(0, 0, picture.width, picture.height);
    drawCard(picture, { ...scene, elements: movie.frame(ms) }, images, box, 0, board.registry.addInkRenderers);
    ctx.restore();
  }

  /** @param now - Animation clock of the owning window. */
  function step(now: number): void {
    if (!playing || !stage.open) return;
    ms = Math.min(duration, ms + Math.max(0, now - last) * speed);
    last = now;
    render();
    if (ms >= duration) pause();
    else tick = board.win.requestAnimationFrame(step);
  }

  /** Refresh accessible state without replacing the focused button. */
  function labels(): void {
    const done = ms === duration;
    toggle.innerHTML = glyph(playing ? "pause" : done ? "rotateCcw" : "play") ?? "";
    toggle.title = playing ? t("暂停", "Pause") : done ? t("重播", "Replay") : t("播放", "Play");
    toggle.setAttribute("aria-label", toggle.title);
    rate.textContent = speed + "×";
    rate.title = t("播放速度", "Playback speed") + " " + rate.textContent;
    rate.setAttribute("aria-label", rate.title);
  }

  /** Freeze while scrubbing or when the tab is hidden. */
  function pause(): void {
    playing = false;
    board.win.cancelAnimationFrame(tick);
    labels();
  }
  /** Start a fresh animation clock after every pause. */
  function switchPlay(): void {
    if (playing) return pause();
    if (ms >= duration) ms = 0;
    playing = true;
    labels();
    last = board.win.performance.now();
    tick = board.win.requestAnimationFrame(step);
  }
  /** Cycle speeds in one compact control. */
  function changeSpeed(): void {
    speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1;
    labels();
  }
  /** Detach timers and handlers even if the owning workspace is destroyed first. */
  function close(): void {
    pause();
    observer.disconnect();
    board.owner.removeEventListener("visibilitychange", pause);
    board.lifetime.signal.removeEventListener("abort", close);
    stage.close();
    stage.remove();
    if (!board.lifetime.signal.aborted) board.root.focus({ preventScroll: true });
  }

  slider.oninput = () => {
    ms = slider.valueAsNumber;
    pause();
    render();
  };
  stage.onkeydown = event => {
    event.stopPropagation();
    if (event.key === "Escape") close();
    else if (event.key === " " && !(event.target instanceof HTMLButtonElement)) switchPlay();
    else return;
    event.preventDefault();
  };
  stage.oncancel = event => { event.preventDefault(); close(); };
  board.lifetime.signal.addEventListener("abort", close, { once: true });
  board.owner.addEventListener("visibilitychange", pause);
  stage.showModal();
  observer.observe(stage);
  labels();
  resize();
  if (images.size) void Promise.allSettled([...images.values()].map(image => image.decode())).then(render);
  last = board.win.performance.now();
  tick = board.win.requestAnimationFrame(step);
}

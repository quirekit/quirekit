import type { QuireResizeGripHandle, QuireResizeGripLimits, QuireResizeGripOptions } from "./types";

/**
 * 把指针拖动、双击复位和方向键调整绑定到一条面板分隔条上。
 *
 * 拖动只在按下时测量一次范围和方向，之后每帧最多写入一次预览宽度；松开时提交最终宽度，
 * 按 Escape 或指针被打断时恢复按下前的宽度。
 *
 * @param options - 分隔条元素与宿主提供的测量、方向和写入回调。
 * @returns 拖动状态查询与解除绑定。
 */
export function bindQuireResizeGrip(options: QuireResizeGripOptions): QuireResizeGripHandle {
  const { grip, measure, direction, update, notify, enabled = () => true } = options;
  const view = grip.ownerDocument.defaultView;
  let drag: { readonly id: number; readonly start: number; readonly sign: 1 | -1; readonly limits: QuireResizeGripLimits; width: number } | undefined;
  let frame = 0;

  /** @param limits - 本次操作的范围。 @param width - 请求的宽度。 @returns 范围内的整数宽度。 */
  const clamp = (limits: QuireResizeGripLimits, width: number) => Math.max(limits.min, Math.min(limits.max, Math.round(width)));

  /** @param limits - 范围。 @param now - 当前宽度。 */
  function publish(limits: QuireResizeGripLimits, now: number): void {
    notify?.({ min: limits.min, max: limits.max, now, dragging: drag !== undefined });
  }

  /** @param x - 指针的视口横坐标。 @returns 由按下位置算出的宽度；没有移动时为按下前的选择。 */
  function widthAt(x: number): number | undefined {
    const { start, sign, limits } = drag!;
    const delta = Math.round(x - start) * sign;
    return delta ? clamp(limits, limits.now + delta) : limits.chosen;
  }

  /** @param event - 分隔条上的主指针按下。 */
  function start(event: PointerEvent): void {
    if (event.button !== 0 || !event.isPrimary || drag || !enabled()) return;
    event.preventDefault();
    event.stopPropagation();
    const limits = measure();
    grip.focus({ preventScroll: true });
    grip.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, start: event.clientX, sign: direction(), limits, width: limits.now };
    publish(limits, limits.now);
  }

  /** @param event - 被捕获的指针移动，合并为每帧一次写入。 */
  function move(event: PointerEvent): void {
    if (drag?.id !== event.pointerId) return;
    const x = event.clientX;
    view?.cancelAnimationFrame(frame);
    frame = view?.requestAnimationFrame(() => {
      if (!drag) return;
      const next = widthAt(x);
      drag.width = next ?? drag.limits.now;
      update(next, false);
      publish(drag.limits, drag.width);
    }) ?? 0;
  }

  /** @param event - 松开时提交；中断、Escape 或解除绑定时恢复。 */
  function finish(event?: PointerEvent): void {
    if (!drag || (event && drag.id !== event.pointerId)) return;
    view?.cancelAnimationFrame(frame);
    const { id, limits } = drag;
    const next = event?.type === "pointerup" ? widthAt(event.clientX) : limits.chosen;
    drag = undefined;
    update(next, true);
    publish(limits, next ?? limits.now);
    if (grip.hasPointerCapture(id)) grip.releasePointerCapture(id);
  }

  /** 恢复默认宽度。 */
  function reset(): void {
    update(undefined, true);
    const limits = measure();
    publish(limits, limits.now);
  }

  /** @param event - 方向键按方向移动分隔条，Home/End 到两端，Enter 复位，Escape 取消拖动。 */
  function keydown(event: KeyboardEvent): void {
    if (!drag && !enabled()) return;
    if (drag && event.key === "Escape") finish();
    else if (event.key === "Enter") reset();
    else if (!drag && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      const limits = measure();
      const step = (event.shiftKey ? 40 : 10) * (event.key === "ArrowLeft" ? -1 : 1);
      const width = event.key === "Home" ? limits.min : event.key === "End" ? limits.max : limits.now + step * direction();
      const next = clamp(limits, width);
      update(next, true);
      publish(limits, next);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  /** @param event - 双击复位，不让底下的编辑器选中文字。 */
  function doubleClick(event: MouseEvent): void {
    if (!enabled()) return;
    event.preventDefault();
    event.stopPropagation();
    reset();
  }

  grip.addEventListener("pointerdown", start);
  grip.addEventListener("pointermove", move);
  grip.addEventListener("pointerup", finish);
  grip.addEventListener("pointercancel", finish);
  grip.addEventListener("lostpointercapture", finish);
  grip.addEventListener("dblclick", doubleClick);
  grip.addEventListener("keydown", keydown);
  return {
    isDragging: () => drag !== undefined,
    destroy() {
      finish();
      grip.removeEventListener("pointerdown", start);
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", finish);
      grip.removeEventListener("pointercancel", finish);
      grip.removeEventListener("lostpointercapture", finish);
      grip.removeEventListener("dblclick", doubleClick);
      grip.removeEventListener("keydown", keydown);
    }
  };
}

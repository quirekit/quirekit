import { onUnmounted } from "vue";

/** 最后一个模态层关闭后，恢复页面的指针操作。 */
function releasePagePointer(): void {
  const { body } = document;
  // 模态层锁定页面时，浮层库会同时写入 data-inert；标记已移除而样式仍在，说明这次还原丢失了。
  if (body.hasAttribute("data-inert") || body.style.pointerEvents !== "none") return;
  body.style.removeProperty("pointer-events");
  if (body.style.length === 0) body.removeAttribute("style");
}

/**
 * 一个模态层关闭的同时打开另一个，且连续发生时，浮层库会丢失页面原有的指针样式，使整页无法点击。
 *
 * @returns 在模态层关闭时调用；组件卸载时自动执行。
 */
export function usePointerRelease(): () => void {
  // 浮层库在微任务里还原样式，因此等到下一个任务再核对。
  const release = (): void => { setTimeout(releasePagePointer); };
  onUnmounted(release);
  return release;
}

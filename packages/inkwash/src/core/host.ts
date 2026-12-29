import type { InkWashController, InkWashHostOptions } from '../types';
import { readInkWashPalette } from './color';
import { createInkWash } from './renderer';

const themeKeys = ['data-qk-scheme', 'data-qk-theme', 'data-theme', 'class', 'style'];

/**
 * 两端挂载相同的渲染器。主题改变只重读配色，动态偏好改变时由宿主替换已释放的画布。
 * @param canvas 已插入文档的新画布。
 * @param options 题材、镜头、动态和主题选项。
 * @param rebuild 请求宿主替换画布。
 * @returns 包含监听清理的镜头控制器，初始化失败时为空。
 */
export function mountInkWash(canvas: HTMLCanvasElement, options: InkWashHostOptions, rebuild: () => void): InkWashController | null {
    const { frozen, themeAttributes, onReady, onError, orbit = 'fixed', ...scene } = options;
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const scheme = window.matchMedia?.('(prefers-color-scheme: dark)');
    let controller: InkWashController;
    try {
        controller = createInkWash(canvas, {
            ...scene, orbit, palette: readInkWashPalette(canvas), reducedMotion: !!frozen || !!motion?.matches,
            onReady: () => { canvas.dataset.ready = 'true'; onReady?.(); },
        });
    } catch (error) {
        onError?.(error);
        return null;
    }
    let frame = 0;
    /** 祖先主题属性可能连续更新，等样式应用后统一重绘。 */
    function repaint(): void {
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            controller.setPalette(readInkWashPalette(canvas));
        });
    }
    const observer = new MutationObserver(repaint);
    for (let node: HTMLElement | null = canvas; node; node = node.parentElement) {
        observer.observe(node, { attributes: true, attributeFilter: themeAttributes ?? themeKeys });
    }
    if (!frozen) motion?.addEventListener('change', rebuild);
    scheme?.addEventListener('change', repaint);
    canvas.addEventListener('inkwasherror', fail);
    canvas.addEventListener('webglcontextlost', fail);

    /** @param event 异步绘制失败或上下文异常丢失。 */
    function fail(event: Event): void {
        destroy();
        onError?.(event instanceof CustomEvent ? event.detail : event);
    }
    /** 主动销毁会释放上下文，先移除监听以免把正常卸载当成错误。 */
    function destroy(): void {
        observer.disconnect();
        cancelAnimationFrame(frame);
        scheme?.removeEventListener('change', repaint);
        motion?.removeEventListener('change', rebuild);
        canvas.removeEventListener('inkwasherror', fail);
        canvas.removeEventListener('webglcontextlost', fail);
        delete canvas.dataset.ready;
        controller.destroy();
    }
    return { ...controller, destroy };
}

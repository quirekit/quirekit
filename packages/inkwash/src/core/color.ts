import type { InkWashPalette } from '../types';

/** @param owner 宿主文档。 @returns 用于解析 CSS 色彩的单像素画布。 */
function swatch(owner: Document): CanvasRenderingContext2D {
    const canvas = owner.createElement('canvas');
    canvas.width = canvas.height = 1;
    return canvas.getContext('2d', { willReadFrequently: true })!;
}

/** @param context 已完成合成的色样。 @returns 归一化 RGB 分量。 */
function rgb(context: CanvasRenderingContext2D): [number, number, number] {
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    return [red! / 255, green! / 255, blue! / 255];
}

/** @param color CSS 颜色字符串，含 oklch 等。 @returns 浏览器换算出的 RGB 分量。 */
export function resolveCssColor(color: string): [number, number, number] {
    const context = swatch(document);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    return rgb(context);
}

/**
 * WebGL 目标不透明，透明画布应透出宿主的纸色。先画最近的底色，再向后叠加祖先。
 * @param canvas 已挂载的画布。
 * @returns 纸面和其上墨迹的实色。
 */
export function readInkWashPalette(canvas: HTMLCanvasElement): InkWashPalette {
    const context = swatch(canvas.ownerDocument);
    const style = getComputedStyle(canvas);
    context.globalCompositeOperation = 'destination-over';
    for (let node: HTMLElement | null = canvas; node; node = node.parentElement) {
        const background = node === canvas ? style.backgroundColor : getComputedStyle(node).backgroundColor;
        context.fillStyle = background;
        context.fillRect(0, 0, 1, 1);
        if (background.startsWith('rgb(')) break;
    }
    context.fillStyle = 'Canvas';
    context.fillRect(0, 0, 1, 1);
    const paper = rgb(context);
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = style.color;
    context.fillRect(0, 0, 1, 1);
    return { paper, ink: rgb(context) };
}

/** ScrollArea 可以启用的滚动轴。 */
export type QuireKitScrollAreaAxis = "horizontal" | "vertical" | "both";

/** ScrollArea 自定义滚动条的显示策略。 */
export type QuireKitScrollAreaVisibility = "always" | "auto";

/** ScrollArea 滚动条的视觉尺寸。 */
export type QuireKitScrollAreaSize = "sm" | "md";

/** ScrollArea 对外报告的规范滚动位置。 */
export interface QuireKitScrollAreaPosition {
  /** viewport 从内容起始侧滚动的水平距离。 */
  readonly x: number;
  /** viewport 从内容顶部滚动的垂直距离。 */
  readonly y: number;
}

/** ScrollArea 可以直接定位的内容边缘。 */
export type QuireKitScrollAreaEdge = "top" | "right" | "bottom" | "left";

/** 滚动轴。 */
export type Axis = "vertical" | "horizontal";

/** 滚动区域各部分的 DOM 引用。 */
export interface ScrollAreaElements {
  /** 根节点，悬停状态以它为准。 */
  readonly root: HTMLElement | null;
  /** 原生滚动的 viewport。 */
  readonly viewport: HTMLElement | null;
  /** viewport 内的内容容器，尺寸变化时重新计算滑块。 */
  readonly content: HTMLElement | null;
  /** 各轴滚动条轨道；未启用的轴为 null。 */
  readonly bars: Readonly<Record<Axis, HTMLElement | null>>;
  /** 各轴滑块。 */
  readonly thumbs: Readonly<Record<Axis, HTMLElement | null>>;
  /** 两个轴都启用时的角落块。 */
  readonly corner: HTMLElement | null;
}

/** Splitter 面板的排列与调整方向。 */
export type QuireKitSplitterOrientation = "horizontal" | "vertical";

/** Splitter 调整柄占用布局的视觉尺寸；pointer 命中区会被独立扩展。 */
export type QuireKitSplitterHandleSize = "sm" | "md";

/** Public callbacks supplied by Ark for a single pointer hit area. */
export interface SplitterDragHandle {
  /** Stable handle identity in its registry. */
  id: string;
  /** The separator owns the gesture's document. */
  element: HTMLElement;
  /** Axis along which panels are arranged. */
  orientation: QuireKitSplitterOrientation;
  /** Begin the primitive's normal pointer tracking. */
  onActivate: (point: { x: number; y: number }) => void;
  /** Finish pointer tracking through the primitive. */
  onDeactivate: () => void;
}

/** Splitter 内置调整柄视觉，custom 由 handle 插槽完整接管。 */
export type QuireKitSplitterHandleVariant =
  | "line"
  | "hover-line"
  | "hover-bar"
  | "grip"
  | "custom";

/** 父容器变化时单个面板保留尺寸的策略。 */
export type QuireKitSplitterResizeBehavior =
  | "preserve-relative-size"
  | "preserve-pixel-size";

/** Splitter 中一个稳定面板的框架无关合同。 */
export interface QuireKitSplitterPanel {
  /** 面板稳定标识，同时参与调整柄和 DOM 标识。 */
  readonly id: string;
  /** 面板的可读名称，用于默认内容及相邻分隔条的可访问说明。 */
  readonly label?: string;
  /** 面板最小尺寸；数字表示百分比，也支持 CSS 像素字符串。 */
  readonly minSize?: number | string;
  /** 面板最大尺寸；数字表示百分比，也支持 CSS 像素字符串。 */
  readonly maxSize?: number | string;
  /** 是否允许通过公开命令折叠面板。 */
  readonly collapsible?: boolean;
  /** 面板折叠后的尺寸。 */
  readonly collapsedSize?: number | string;
  /** 父容器变化时保留相对尺寸或像素尺寸。 */
  readonly resizeBehavior?: QuireKitSplitterResizeBehavior;
}

/** panel 插槽接收的稳定面板上下文。 */
export interface QuireKitSplitterPanelSlotProps {
  /** 当前面板合同。 */
  readonly panel: QuireKitSplitterPanel;
  /** 当前面板在 DOM 中的位置。 */
  readonly index: number;
  /** 当前面板百分比尺寸。 */
  readonly size: number;
}

/** handle 插槽接收的稳定调整柄上下文。 */
export interface QuireKitSplitterHandleSlotProps {
  /** 调整柄之前的面板。 */
  readonly before: QuireKitSplitterPanel;
  /** 调整柄之后的面板。 */
  readonly after: QuireKitSplitterPanel;
  /** 调整柄在 DOM 中的位置。 */
  readonly index: number;
  /** 当前布局方向。 */
  readonly orientation: QuireKitSplitterOrientation;
}

/** Splitter 调整过程报告的稳定公开详情。 */
export interface QuireKitSplitterResizeDetails {
  /** 所有面板按 DOM 顺序排列的最新百分比尺寸。 */
  readonly sizes: readonly number[];
  /** 本次调整所使用的调整柄标识。 */
  readonly resizeTriggerId: string | null;
}

/** Splitter 面板展开或折叠后的稳定公开详情。 */
export interface QuireKitSplitterPanelChangeDetails {
  /** 状态发生变化的面板标识。 */
  readonly panelId: string;
  /** 变化后的面板百分比尺寸。 */
  readonly size: number;
}

/** Splitter 组件模板引用公开的命令。 */
export interface QuireKitSplitterHandle {
  /** 返回当前全部面板尺寸。 */
  readonly getSizes: () => number[];
  /** 设置全部面板尺寸。 */
  readonly setSizes: (sizes: number[]) => void;
  /** 恢复初始面板尺寸。 */
  readonly resetSizes: () => void;
  /** 折叠指定面板。 */
  readonly collapsePanel: (panelId: string) => void;
  /** 展开指定面板。 */
  readonly expandPanel: (panelId: string, minSize?: number) => void;
  /** 调整指定面板尺寸。 */
  readonly resizePanel: (panelId: string, size: number) => void;
}

/** 可拖动分隔条当前的可调范围，单位为 CSS 像素。 */
export interface QuireResizeGripLimits {
  /** 最小宽度。 */
  readonly min: number;
  /** 最大宽度。 */
  readonly max: number;
  /** 当前宽度。 */
  readonly now: number;
  /** 用户已选定的宽度；未选定时为 undefined，表示使用默认宽度。 */
  readonly chosen: number | undefined;
}

/** 分隔条对外报告的状态。 */
export interface QuireResizeGripState {
  /** 最小宽度。 */
  readonly min: number;
  /** 最大宽度。 */
  readonly max: number;
  /** 当前宽度。 */
  readonly now: number;
  /** 是否正被主指针拖动。 */
  readonly dragging: boolean;
}

/** 绑定一条调整面板宽度的分隔条所需的宿主回调。 */
export interface QuireResizeGripOptions {
  /** 分隔条元素，接收指针、双击与键盘事件。 */
  readonly grip: HTMLElement;
  /** @returns 当前能否调整；返回 false 时分隔条不响应任何操作。默认始终可以。 */
  readonly enabled?: (() => boolean) | undefined;
  /** @returns 当前可调范围；只在按下指针、按键或复位时读取，拖动过程中不再测量布局。 */
  readonly measure: () => QuireResizeGripLimits;
  /** @returns 指针向右移动时宽度增加为 1，减少为 -1。 */
  readonly direction: () => 1 | -1;
  /**
   * 写入宽度。
   * @param width - 已限制在范围内的宽度；undefined 表示恢复默认宽度。
   * @param commit - false 表示拖动中的预览，true 表示松开、按键或复位后的最终宽度。
   */
  readonly update: (width: number | undefined, commit: boolean) => void;
  /** @param state - 范围、当前宽度或拖动状态变化后的状态。 */
  readonly notify?: ((state: QuireResizeGripState) => void) | undefined;
}

/** 已绑定分隔条的控制句柄。 */
export interface QuireResizeGripHandle {
  /** @returns 是否有拖动正在进行。 */
  readonly isDragging: () => boolean;
  /** 取消进行中的拖动并移除全部监听。 */
  readonly destroy: () => void;
}

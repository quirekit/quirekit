import type { Ref } from "react";
import type { QuireKitImageCrop, QuireKitImageCropperProps, QuireKitImageCropperApi, QuireKitImageCropResult } from "@quirekit/ui/shared";
import type { CSSProperties, HTMLAttributes, ImgHTMLAttributes, MouseEvent, ReactNode, RefObject } from "react";
import type { QuireKitImagePreviewItem, QuireKitImagePreviewOptions, QuireKitImagePreviewProps, QuireKitImagePreviewToolbarSlotProps } from "@quirekit/ui/shared";

/** Preview with optional navigation ownership and custom controls. */
export interface QuireImagePreviewProps extends QuireKitImagePreviewProps {
  /** Modal visibility request. */
  onOpenChange?: (open: boolean) => void;
  /** Navigation request. */
  onIndexChange?: (index: number) => void;
  /** Launcher. */
  children?: (scope: { open: (index?: number) => void; index: number }) => ReactNode;
  /** Actions for the current image. */
  actions?: ((scope: { item: QuireKitImagePreviewItem | undefined; index: number }) => ReactNode) | undefined;
  /** Named toolbar extension. */
  renderToolbarItem?: (scope: QuireKitImagePreviewToolbarSlotProps) => ReactNode;
}

/** Gallery region. */
export interface GroupProps extends QuireKitImagePreviewOptions {
  /** Focus owner when the trigger is removed. */
  fallbackRef: RefObject<HTMLElement | null>;
  /** Member images. */
  children: ReactNode;
  /** Actions associated with the active preview. */
  actions?: QuireImagePreviewProps["actions"];
  /** Only register inline images in this document scope. */
  prose?: boolean;
}

/** DOM member with a stable identity independent of its current URL. */
export interface Member {
  /** Element for sorting by document order. */
  element: HTMLElement;
  /** Preview source and metadata. */
  item: QuireKitImagePreviewItem;
}

/** Scoped membership and navigation requests. */
export interface Gallery {
  /** Register a connected preview source. */
  register: (entry: Member) => () => void;
  /** Open only if the group owns this image. */
  open: (id: string, trigger: HTMLElement, options?: QuireKitImagePreviewOptions) => boolean;
}

/** Source state supplied to replacement content. */
export interface MediaState {
  /** Current candidate. */
  src: string;
  /** Whether the primary source failed. */
  fallback: boolean;
}

/** Source, thumbnail and preview. */
export interface QuireImageProps extends Omit<HTMLAttributes<HTMLSpanElement>, "onLoad" | "onError" | "placeholder">,
  Pick<ImgHTMLAttributes<HTMLImageElement>, "srcSet" | "sizes" | "loading" | "decoding" | "crossOrigin" | "referrerPolicy" | "fetchPriority"> {
  /** Primary resource. */
  src: string;
  /** Image alternative. */
  alt: string;
  /** Reserved width. */
  width?: number | string;
  /** Reserved height. */
  height?: number | string;
  /** Intrinsic proportion. */
  aspectRatio?: number | string;
  /** Object fitting. */
  fit?: CSSProperties["objectFit"];
  /** Object position. */
  position?: string;
  /** Secondary resource. */
  fallback?: string;
  /** Allow viewing the original. */
  preview?: boolean;
  /** Show magnification hint. */
  previewHint?: boolean;
  /** High resolution resource. */
  previewSrc?: string;
  /** Stable gallery identity. */
  previewId?: string;
  /** Appearance and navigation preferences. */
  previewOptions?: QuireKitImagePreviewOptions;
  /** Successfully decoded resource. */
  onLoad?: (image: HTMLImageElement) => void;
  /** Resource failure. */
  onError?: (error: Event) => void;
  /** Cancelable preview request. */
  onPreview?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Loading content. */
  placeholder?: ReactNode | ((state: MediaState) => ReactNode);
  /** Failure recovery. */
  renderError?: ((state: MediaState & { retry: () => void }) => ReactNode) | undefined;
}

/** Document and gallery scope. */
export interface QuireProseProps extends HTMLAttributes<HTMLElement> {
  /** Native reading region. */
  as?: "article" | "section" | "div";
  /** Block rhythm. */
  density?: "compact" | "comfortable";
  /** Width allocation. */
  tableWidth?: "fill" | "content";
  /** Gallery appearance. */
  imagePreviewOptions?: QuireKitImagePreviewOptions;
}

/** Non-destructive editing and explicit export of original pixels. */
export interface QuireImageCropperProps extends Omit<QuireKitImageCropperProps, "crossorigin" | "referrerpolicy"> {
  /** Native request credentials for both the probe and displayed image. */
  crossOrigin?: QuireKitImageCropperProps["crossorigin"];
  /** Referrer policy for both image requests. */
  referrerPolicy?: QuireKitImageCropperProps["referrerpolicy"];
  /** Current source insets. */
  value?: QuireKitImageCrop;
  /** Starting insets. */
  defaultValue?: QuireKitImageCrop;
  /** Crop changes in source space. */
  onValueChange?: (crop: QuireKitImageCrop) => void;
  /** Selected ratio. */
  aspectRatio?: number;
  /** Requested ratio, undefined for free editing. */
  onAspectRatioChange?: (ratio: number | undefined) => void;
  /** First usable geometry per measurement session. */
  onReady?: (result: QuireKitImageCropResult) => void;
  /** Current output dimensions. */
  onChange?: (result: QuireKitImageCropResult) => void;
  /** Source or model error. */
  onError?: (error: Error) => void;
  /** Export controls. */
  ref?: Ref<QuireKitImageCropperApi>;
  /** Custom footer. */
  children?: (scope: { result: QuireKitImageCropResult | null; reset: () => void }) => ReactNode;
}

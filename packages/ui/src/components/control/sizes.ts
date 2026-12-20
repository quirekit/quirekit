import type { QuireKitControlSize } from "./types";

/** Default single-line size shared by both adapters. */
export const defaultControlSize = "md" as const;

/** 将公开 size 映射到已有语义 token，所有同排控件共用这份对应关系。 */
export const quireKitControlSizes = Object.freeze({
  xs: Object.freeze({ height: "compact", typography: "compact" }),
  sm: Object.freeze({ height: "dense", typography: "compact" }),
  md: Object.freeze({ height: "default", typography: "compact" }),
  lg: Object.freeze({ height: "regular", typography: "control" }),
  xl: Object.freeze({ height: "comfortable", typography: "control" })
} as const satisfies Record<QuireKitControlSize, { readonly height: string; readonly typography: string }>);

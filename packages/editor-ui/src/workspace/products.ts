import { createTheme, defaultTheme, type QuireKitTheme } from "@quirekit/ui/shared";
import type { OfficeProduct } from "./types";

/** Stable command domains. Extension tabs are merged by hosts at their own registered positions. */
export const officeTabs = {
  sheet: [["home","开始","Home"], ["insert","插入","Insert"], ["data","数据","Data"], ["formulas","公式","Formulas"],
    ["collaboration","协作","Collaboration"], ["view","视图","View"], ["efficiency","效率","Efficiency"]],
  pptx: [["home","开始","Home"], ["insert","插入","Insert"], ["design","设计","Design"], ["transition","切换","Transitions"],
    ["animation","动画","Animations"], ["show","放映","Slide show"], ["review","审阅","Review"], ["view","视图","View"]],
  pdf: [["edit","编辑","Edit"], ["pages","页面","Pages"], ["review","审阅","Review"]],
  ofd: [["home","开始","Home"], ["insert","插入","Insert"], ["page","页面","Page"], ["view","视图","View"], ["review","审阅","Review"]]
} as const;

const documentHeader = {
  brand: "brand-mark qk-editor-brand-mark",
  status: "modified-dot", tabs: "task-tabs"
} as const;

/** Product-owned selectors and icons for the same header slots in both adapters. */
export const officeHeaderParts = {
  sheet: {
    frame: "qe-chrome", brand: "qe-product-icon", icon: "fileSpreadsheet",
    title: "qe-title", status: "qe-modified", tabs: "qe-task-tabs", mobileTabs: "qe-tool-tabs"
  },
  pdf: {
    brand: "pdf-brand", icon: "fileText",
    title: "pdf-filename", status: "pdf-dirty", tabs: "pdf-tabs"
  },
  pptx: { ...documentHeader, icon: "monitor" },
  ofd: { ...documentHeader, saving: "is-saving", icon: "fileText" }
} as const;

/**
 * Changes a theme between light and dark while keeping its brand color and profile.
 * @param theme - Product or host theme.
 * @param scheme - Requested color scheme; the theme's own when omitted.
 * @returns The same theme when it already uses that scheme.
 */
export function themeInScheme(theme: QuireKitTheme, scheme: "light" | "dark" | undefined): QuireKitTheme {
  return !scheme || theme.scheme === scheme ? theme
    : createTheme({ scheme, profile: theme.profile, sources: theme.sources });
}

/** @param product - Product receiving the shared theme. @returns The same semantic source for either renderer. */
export function officeTheme(product: OfficeProduct) {
  if (product === "ofd") return defaultTheme;
  const primary = { sheet:"#08745a", pptx:"#d4441c", pdf:"#d63f3f" }[product];
  return createTheme({ profile:product === "sheet" ? "precision" : "stone", sources:{primary} });
}

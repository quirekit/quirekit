import type { WhiteboardPdf, WhiteboardPage } from "@quirekit/whiteboard";
import type { Scene, Tool, ViewAnchor } from "../model/types";

export type Page = WhiteboardPage & { readonly scene: Scene };
export type PageState = { readonly pdf?: WhiteboardPdf | undefined; readonly pages: readonly Page[]; readonly active: number };
export type PageAction = "add" | "duplicate" | "rename" | "left" | "right" | "remove";
export type PageEntry = { before: PageState; after: PageState; drawing?: Tool | undefined };

/** A single request scoped to the page that opened it. */
interface PageTaskBase {
  /** Accessible heading of this operation. */ readonly label: string;
  /** Display name, including the fallback for an untitled page. */ readonly name: string;
  /** Cancel this request without modifying the book. */ close(): void;
}

/** Commands for a single page in the strip or overview. */
export interface WhiteboardPageMenu extends PageTaskBase {
  /** Presentation selected for the current container. */ readonly kind: "menu" | "sheet";
  /** Trigger location in viewport CSS pixels. */ readonly point: import("@quirekit/ui").QuireKitMenuAnchorPoint;
  /** Preferred side of the trigger. */ readonly placement: "top-end" | "bottom-start";
  /** Preferred desktop width in CSS pixels. */ readonly width: number;
  /** Desktop commands with separators. */ readonly items: readonly import("@quirekit/ui").QuireKitMenuEntry[];
  /** Touch actions with the same identities. */ readonly actions: readonly import("@quirekit/ui").QuireKitActionSheetAction[];
  /** @param value - Enabled command identity. */ select(value: string): void;
}

/** Explicit name editing or removal confirmation after a menu choice. */
export interface WhiteboardPageDialog extends PageTaskBase {
  /** Operation to confirm. */ readonly kind: "rename" | "remove";
  /** Actual title without the fallback. */ readonly value: string;
  /** Field label or deletion message. */ readonly prompt: string;
  /** Maximum page title length. */ readonly limit: number;
  /** Localized cancel action. */ readonly cancel: string;
  /** Localized commit action. */ readonly confirm: string;
  /** @param value - User-entered name, ignored on deletion. */ submit(value: string): void;
}

/** Page controls for hosts rendering their own menus and dialogs. */
export type WhiteboardPageTask = WhiteboardPageMenu | WhiteboardPageDialog;

/** A private workspace location, excluded from native files and shared page content. */
export interface WhiteboardBookmark extends ViewAnchor {
  /** Stable page identity, even after reordering. */ readonly pageId: string;
  /** Whether the page followed the viewport when last displayed. */ readonly fitted: boolean;
  /** Frame width in CSS pixels. */ readonly width: number;
  /** Frame height in CSS pixels. */ readonly height: number;
}

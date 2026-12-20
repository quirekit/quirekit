import type {
  DiffHunk, QuireKitDiffViewerProps, QuireKitDiffViewerView, QuireKitJsonViewerProps, QuireKitJsonViewerView,
  QuireKitTerminalOutputProps
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ComponentPropsWithoutRef, Ref } from "react";

/** JSON source with a bounded, lazily expanded tree. */
export interface QuireJsonViewerProps extends QuireKitJsonViewerProps, Omit<ComponentPropsWithRef<"section">, "children"> {
  /** Requests a switch between tree and source. */
  onViewChange?: (view: QuireKitJsonViewerView) => void;
}

/** Unified patch with independently collapsible change groups. */
export interface QuireDiffViewerProps extends QuireKitDiffViewerProps, Omit<ComponentPropsWithRef<"section">, "children"> {
  /** Requests a switch between changes and source. */
  onViewChange?: (view: QuireKitDiffViewerView) => void;
}

/** Imperative scrolling for a host with a separate follow action. */
export interface QuireTerminalOutputHandle {
  /** Resume automatic tail following. */
  scrollToLatest: () => void;
}

/** Read-only stream projection with bounded ANSI parsing. */
export interface QuireTerminalOutputProps extends QuireKitTerminalOutputProps,
  Omit<ComponentPropsWithoutRef<"section">, "children"> {
  /** Exposes the follow action. */
  ref?: Ref<QuireTerminalOutputHandle>;
}

/** A tree entry with independent disclosure, page and scalar state. */
export interface JsonNodeProps {
  /** Parsed JSON value. */
  value: unknown;
  /** Property key or array index, absent at the root. */
  name: string | null;
  /** Zero-based nesting level. */
  depth: number;
  /** Nesting limit. */
  maxDepth: number;
  /** Initial and incremental child count. */
  pageSize: number;
  /** Maximum collapsed serialized scalar length. */
  maxValueLength: number;
}

/** One verified change group. */
export interface HunkProps {
  /** Parsed rows with original line numbers. */
  hunk: DiffHunk;
  /** Row limit before manual expansion. */
  limit: number;
}

/** Shared raw source surface used on request and when parsing is unavailable. */
export interface ViewerSourceProps {
  /** Host recipe and syntax label. */
  language: "json" | "diff";
  /** Original source, used verbatim on expansion. */
  source: string;
  /** Character budget before manual expansion. */
  limit: number;
  /** Scroll viewport height cap. */
  maxHeight: number;
  /** Accessible name of the viewer. */
  label: string;
}

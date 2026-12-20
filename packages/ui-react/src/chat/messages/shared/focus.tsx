import { Component, createRef } from "react";
import type { FocusBoundaryProps } from "./types";

/**
 * Capture the old focus before React mutates descendants. The closest surviving
 * owner restores lost focus first, without listeners or scans of streamed text.
 */
export class FocusBoundary extends Component<FocusBoundaryProps, unknown, Element | null> {
  private readonly root = createRef<HTMLElement>();

  /** @returns Focus inside this boundary, immediately before a DOM patch. */
  getSnapshotBeforeUpdate() {
    const root = this.root.current;
    const active = root?.ownerDocument.activeElement;
    return active && root?.contains(active) ? active : null;
  }

  /**
   * @param _props - Previous container attributes.
   * @param _state - No local UI state.
   * @param previous - Previously focused descendant, if any.
   */
  componentDidUpdate(_props: FocusBoundaryProps, _state: unknown, previous?: Element | null) {
    const root = this.root.current;
    if (!root || !previous) return;
    const doc = root.ownerDocument;
    if (this.props.disabledTarget && previous.matches("button:disabled") &&
      (doc.activeElement === doc.body || doc.activeElement === previous)) {
      this.props.disabledTarget.current?.focus({ preventScroll: true });
    } else if (!previous.isConnected && doc.activeElement === doc.body) root.focus({ preventScroll: true });
  }

  /** @returns A single semantic element with no additional wrapper. */
  render() {
    const { as: Tag = "div", disabledTarget, ...rest } = this.props;
    return <Tag {...rest} ref={(element: HTMLElement | null) => { this.root.current = element; }} />;
  }
}

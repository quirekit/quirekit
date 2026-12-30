import type { QuireKitTabsItem } from "./types";

/** One close request, resolved when the owner removes the tab. */
export interface QuireKitTabsClosing {
  /** Tab the user asked to close. */
  readonly value: string;
  /** Tab to select when the closed one was selected. */
  readonly next: string | undefined;
  /** Whether keyboard focus sat inside the tab list. */
  readonly focused: boolean;
}

/**
 * Pick the enabled tab that takes over after closing: the following one, then the preceding one.
 * @param items - Tabs in display order, still containing the closed one.
 * @param value - Closed tab.
 * @returns The neighbour, or undefined when no enabled tab remains.
 */
export function tabAfterClose(items: readonly QuireKitTabsItem[], value: string): string | undefined {
  const index = items.findIndex(item => item.value === value);
  const order = [...items.slice(index + 1), ...items.slice(0, Math.max(index, 0)).reverse()];
  return order.find(item => item.disabled !== true && item.value !== value)?.value;
}

/**
 * Capture the state a close request needs, before the owner changes the items.
 * @param items - Tabs in display order.
 * @param value - Tab to close.
 * @param list - Mounted tab list.
 * @returns The pending request.
 */
export function requestTabClose(items: readonly QuireKitTabsItem[], value: string, list: HTMLElement | null | undefined): QuireKitTabsClosing {
  return { value, next: tabAfterClose(items, value), focused: !!list?.contains(list.ownerDocument.activeElement) };
}

/**
 * Return keyboard focus to the selected tab once the closed one has left the list.
 * @param list - Mounted tab list.
 */
export function focusSelectedTab(list: HTMLElement | null | undefined): void {
  list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
}

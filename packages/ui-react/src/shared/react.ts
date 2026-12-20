import { forwardRef, type ReactElement, version } from "react";

const react18 = version.startsWith("18.");

/**
 * React 18 passes refs separately. Keep one render function and the original
 * JSX signature (including polymorphic tags) in both React versions.
 * @param render - Component accepting its native or imperative ref in props.
 * @param name - Display name for components produced by a factory.
 * @returns A ref-forwarding component without an extra element or render boundary.
 */
export function withRef<Props extends object, Result extends ReactElement | null>(
  render: (props: Props) => Result, name?: string
): (props: Props) => Result {
  // Choose once when defining the component. React 19 keeps the original render
  // function and never strips or reconstructs the props object for a ref.
  if (!react18) return name ? Object.assign(render, { displayName: name }) : render;
  const component = forwardRef<unknown, Props>((props, ref) =>
    render((ref == null ? props : { ...props, ref }) as Props));
  component.displayName = name ?? render.name;
  return component as unknown as typeof render;
}

/**
 * A public imperative handle belongs to the outer component. Keep it out of
 * JSX spreads on ordinary function components, without copying unreferenced props.
 * @param props - Props forwarded to a presentation component.
 * @returns Presentation props without a second owner for the handle.
 */
export function withoutRef<Props extends { ref?: unknown }>(props: Props): Omit<Props, "ref"> {
  if (props.ref == null) return props;
  const { ref: _ref, ...rest } = props;
  return rest;
}

/** React 18 expects the lowercase native name for image fetch hints. */
export const fetchPriorityAttribute = react18 ? "fetchpriority" : "fetchPriority";

// React 18 drops unknown booleans, but accepts the HTML attribute name as
// its true value. React 19 and its DOM types expect a boolean.
const inertValue = (react18 ? "inert" : true) as true;

/**
 * @param inactive - Whether to exclude the subtree from interaction.
 * @returns The native inert attribute, omitted for active content.
 */
export function inertAttribute(inactive: boolean | undefined): true | undefined {
  return inactive ? inertValue : undefined;
}

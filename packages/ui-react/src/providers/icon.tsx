import { createContext, useContext, type CSSProperties } from "react";
import { quireIconRegistry } from "@quirekit/ui/shared";
import { withRef } from "../shared/react";
import type { QuireIconProps, QuireIconProviderProps } from "./types";

const Registry = createContext<QuireIconProviderProps["registry"]>(quireIconRegistry);

/** @param props - Registry and subtree. @returns Descendants using the supplied artwork. */
export function QuireIconProvider({ registry, children }: QuireIconProviderProps) {
  return <Registry.Provider value={registry}>{children}</Registry.Provider>;
}

/** @param props - Normalized artwork and accessible label. @returns An inline SVG box. */
export const QuireIcon = /* @__PURE__ */ withRef(function QuireIcon({ name, data, label, size = 16, accentColor, empty, className, style, ...rest }: QuireIconProps) {
  const registry = useContext(Registry);
  const icon = data ?? (name === undefined ? undefined : registry.resolve(name));
  const missing = !data && name !== undefined && !registry.has(name);
  const variables = { "--qk-icon-accent": accentColor, "--qk-icon-optical-scale": String(icon?.opticalScale ?? 1) };
  return <span {...rest} className={["qk-icon", "qk-icon--" + size, className].filter(Boolean).join(" ")}
    role={label === undefined ? undefined : "img"} aria-label={label} aria-hidden={label === undefined || undefined}
    data-icon-name={name} data-icon-source={icon?.source} data-icon-missing={missing || undefined}
    data-icon-empty={empty || undefined} data-mirror-rtl={icon?.mirrorInRtl || undefined}
    style={{ ...variables, ...style } as CSSProperties} dangerouslySetInnerHTML={{ __html: icon?.svg ?? "" }} />;
});

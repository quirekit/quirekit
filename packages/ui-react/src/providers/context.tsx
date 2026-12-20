import { LocaleProvider } from "@ark-ui/react/locale";
import { createContext, useContext, useEffect, useMemo, type PropsWithChildren } from "react";
import {
  getQuireKitEditorIconCatalog, getQuireKitEditorIconGroups, quireKitDefaultLocale, resolveQuireKitLocale, resolveThemeScope, resolveThemeSurfaceStyle, trackQuireKitInputModality,
  type QuireKitMessageScope, type QuireKitThemeScope
} from "@quirekit/ui/shared";
import type { QuireThemeProviderProps, QuireLocaleProviderProps, QuireOverlayProviderProps } from "./types";

export const Theme = createContext<QuireKitThemeScope | undefined>(undefined);
const Locale = createContext(quireKitDefaultLocale);
export const Overlay = createContext<Omit<QuireOverlayProviderProps, "children">>({});
export const InheritedPortals = createContext(false);
export const ModalOwner = createContext(false);

/** @returns The nearest theme, if supplied by the host. */
export function useQuireKitTheme() {
  return useContext(Theme)?.theme;
}

/** @returns Active BCP 47 language tag. */
export function useQuireKitLocale() {
  return useContext(Locale).code;
}

/** @param scope - Component message group. @returns Localized component text. */
export function useQuireKitMessages<Scope extends QuireKitMessageScope>(scope: Scope) {
  return useContext(Locale).messages[scope];
}

/** @param props - Child tree with optional portal bridge. @returns Scoped variables with stable identity. */
export function ThemeSurface({ children, bridge, localHost }: PropsWithChildren<{ bridge?: boolean; localHost?: boolean }>) {
  const scope = useContext(Theme);
  useEffect(() => trackQuireKitInputModality(document), []);
  return scope ? <div data-qk-theme-surface="" data-qk-scheme={scope.theme.scheme}
    style={resolveThemeSurfaceStyle(scope.theme, bridge ? "bridge" : "contents",
      !bridge ? scope.parent : localHost ? scope.host : undefined)}>{children}</div> : children;
}

/** @param props - Theme and descendants. @returns A scoped theme, optionally with a physical surface. */
export function QuireThemeProvider({ theme, overrides, surface = true, inheritPortals, children }: QuireThemeProviderProps) {
  const inherited = useContext(InheritedPortals);
  const parent = useContext(Theme);
  const scope = useMemo(() => resolveThemeScope(parent, theme, overrides), [parent, theme, overrides]);
  return <Theme.Provider value={scope}><InheritedPortals.Provider value={inheritPortals ?? inherited}>
    {surface ? <ThemeSurface>{children}</ThemeSurface> : children}
  </InheritedPortals.Provider></Theme.Provider>;
}

/** @param props - Language and overrides. @returns Localized descendants. */
export function QuireLocaleProvider({ locale = quireKitDefaultLocale.code, packs, children }: QuireLocaleProviderProps) {
  const value = useMemo(() => resolveQuireKitLocale(locale, packs), [locale, packs]);
  return <Locale.Provider value={value}><LocaleProvider locale={value.code}>{children}</LocaleProvider></Locale.Provider>;
}

/** @param props - Host overlay location and descendants. @returns Scoped overlay destination. */
export function QuireOverlayProvider({ children, target, strategy }: QuireOverlayProviderProps) {
  const value = useMemo(() => ({ ...(target && { target }), ...(strategy && { strategy }) }), [target, strategy]);
  return <Overlay.Provider value={value}>{children}</Overlay.Provider>;
}

/** @returns Localized editor icon groups and entries. */
export function useQuireKitEditorIconCatalog() {
  const text = useQuireKitMessages("iconCatalog");
  return useMemo(() => ({ groups: getQuireKitEditorIconGroups(text), entries: getQuireKitEditorIconCatalog(text) }), [text]);
}

/** @param explicit - Optional local destination. @returns Effective host and positioning strategy. */
export function useQuireOverlayHost(explicit?: string | HTMLElement) {
  const { target, strategy } = useContext(Overlay);
  const modal = useContext(ModalOwner);
  return { target: explicit ?? (modal ? undefined : target) ?? "body", strategy: modal ? undefined : strategy };
}

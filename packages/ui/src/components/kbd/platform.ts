/** @returns Whether the viewer is on Apple hardware, where the command key replaces Ctrl. */
function isApple(): boolean {
  if (typeof navigator === "undefined") return false;
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? "";
  return /mac|iphone|ipad|ipod/iu.test(platform);
}

/**
 * Shows the shortcut modifier for the viewer's platform instead of a combined "Ctrl/⌘" catalog notation.
 *
 * @param text - Label, tooltip or key text that may contain the combined notation.
 * @returns Text with ⌘ on Apple platforms and Ctrl elsewhere; text without the notation is returned unchanged.
 */
export function formatQuireKitShortcut(text: string): string {
  return text.includes("Ctrl/⌘") ? text.replaceAll("Ctrl/⌘", isApple() ? "⌘" : "Ctrl") : text;
}

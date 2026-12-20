/**
 * Formats keycaps for the file actions the host binds. This does not register any shortcuts.
 * @param platform Platform of the workspace's owning window.
 * @returns Ordered keycaps for each standard file action.
 */
export function projectFileShortcuts(platform: string) {
  const apple = /Mac|iPhone|iPad/u.test(platform);
  const mod = apple ? "⌘" : "Ctrl";
  return {
    open: [mod, "O"],
    save: [mod, "S"],
    saveAs: apple ? ["⇧", mod, "S"] : [mod, "Shift", "S"],
    print: [mod, "P"],
  };
}

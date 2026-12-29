/**
 * Shows the requested settings group and preserves access to the close button on first entry.
 * @param root - Mounted settings directory.
 * @param targetId - Stable id of the requested section.
 */
export function revealClassicSettingsSection(root: HTMLElement | null, targetId: string | null): void {
  if (targetId === null || !root) return;
  const target = [...root.querySelectorAll<HTMLElement>(
    "[data-global-settings-section]"
  )].find(element => element.dataset.globalSettingsSection === targetId);
  if (!target) return;
  // Opening the first group should also reveal the panel title and its close action.
  if (target === root.firstElementChild) {
    const sidebar = target.closest<HTMLElement>(".qk-classic-editor__sidebar");
    if (sidebar) {
      sidebar.scrollTop = 0;
      return;
    }
  }
  target.scrollIntoView?.({ block: "start" });
}

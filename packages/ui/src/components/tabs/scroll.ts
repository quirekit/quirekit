/**
 * Keep a selected trigger in view when a contextual task becomes active without a click.
 * @param list - Mounted tablist owned by the active Ark instance.
 * @returns Disposal of the local observer.
 */
export function connectTabReveal(list:HTMLElement):()=>void {
  const doc = list.ownerDocument;
  const view = doc.defaultView;

  /** Scroll the nearest tab viewport horizontally. Never call scrollIntoView on the surrounding document. */
  function reveal():void {
    if (!view || !list.isConnected || !list.classList.contains("qk-tabs__list--horizontal") ||
        list.classList.contains("qk-tabs__list--wrap")) return;
    const selected = list.querySelector<HTMLElement>(':scope > [role="tab"][aria-selected="true"], :scope > .qk-tabs__item > [role="tab"][aria-selected="true"]');
    if (!selected) return;
    const root = list.parentElement;
    // External ribbons often place the scrollbar on the immediate wrapper of the tab set.
    const header = root?.hasAttribute("data-external") ? root.parentElement : undefined;
    for (const owner of [list,root,header]) {
      if (!owner || owner === doc.body || owner === doc.documentElement || owner === doc.scrollingElement ||
          owner.clientWidth <= 0 || owner.scrollWidth <= owner.clientWidth ||
          !/^(auto|scroll)$/u.test(view.getComputedStyle(owner).overflowX)) continue;
      const row = owner.getBoundingClientRect(), tab = selected.getBoundingClientRect();
      const left = row.left + owner.clientLeft;
      const right = left + owner.clientWidth;
      if (tab.left < left) owner.scrollLeft += tab.left-left;
      else if (tab.right > right) owner.scrollLeft += tab.right-right;
      break;
    }
  }

  // Ark remains the single source of truth for both controlled and uncontrolled selection.
  const observer = view && new view.MutationObserver(records => {
    if (records.some(record => record.target === list ||
        (record.type === "attributes" && (record.target as Element).closest('[role="tablist"]') === list))) reveal();
  });
  observer?.observe(list,{attributeFilter:["aria-selected"],childList:true,subtree:true});
  reveal();
  return () => observer?.disconnect();
}

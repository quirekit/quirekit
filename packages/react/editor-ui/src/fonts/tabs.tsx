import type { ReactNode } from "react";
import { QuireBadge, QuireTabs } from "@quirekit/ui-react";
import type { editorFontHubNavigation } from "@quirekit/editor-ui/controls";

/** @param props Localized tabs, controlled view and its active library content.
 * @returns The active panel. Inactive tabs must not mount the same form twice. */
export function EditorFontHubTabs(props: {
  navigation: ReturnType<typeof editorFontHubNavigation>;
  view: string;
  onChange: (value: string) => void;
  children: ReactNode | ((item: ReturnType<typeof editorFontHubNavigation>["tabs"][number]) => ReactNode);
}) {
  const { navigation: { title, tabs, count }, view, onChange, children } = props;
  return <div className="qk-font-hub">
    <QuireTabs label={title} className="qk-font-hub__tabs" items={tabs} value={view} onValueChange={onChange}
      lazyMount contentPadding="none" renderTrigger={item => {
        const total = count(item.value);
        return <span className="qk-font-hub__tab-label">{item.label}
          {total !== undefined && <QuireBadge color="neutral" variant="soft" size="xs" count={total} showZero label={String(total)}/>}
        </span>;
      }} renderContent={(item, active) => active && <section aria-label={item.label}
        className={["qk-font-hub__panel", view === "sources" && "qk-font-hub__panel--scroll"].filter(Boolean).join(" ")}>
        {typeof children === "function" ? children(item) : children}
      </section>}/>
  </div>;
}

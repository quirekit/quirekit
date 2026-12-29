import { useMenuTaskReady } from "@quirekit/editor-ui-react";
import { mdShortcutGroups, mdShortcutKeys } from "@quirekit/md-editor/controls";
import { QuireDialogContent, QuireDialogRoot, QuireKbd } from "@quirekit/ui-react";
import { useMdControls } from "../controls/context";

/** @param props - Installed command sets and dismissal. @returns The current editor's platform-specific key reference. */
export function ShortcutReference({ comments, blockMenu, close }: { comments: boolean; blockMenu: boolean; close: () => void }) {
  const { locale, text } = useMdControls();
  const groups = mdShortcutGroups(locale, { comments, blockMenu });
  return <QuireDialogRoot open={useMenuTaskReady()} onOpenChange={open => { if (!open) close(); }}>
    <QuireDialogContent title={text.shortcuts} size="large" data-qk-not-prose>
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-3">
        {groups.map(group => <section key={group.title} className="min-w-0">
          <h3 className="qk-type-helper text-qk-text-secondary mb-3">{group.title}</h3>
          <dl className="m-0">
            {group.items.map(item => <div key={item.id} className="flex items-center justify-between gap-qk-inline py-1.5">
              <dt className="qk-type-compact min-w-0 truncate">{item.label}</dt>
              <dd className="m-0 flex shrink-0 items-center gap-1">
                {mdShortcutKeys(item.id)?.map((key, index) => <QuireKbd key={index} keys={[key]} size="sm" />)}
              </dd>
            </div>)}
          </dl>
        </section>)}
      </div>
    </QuireDialogContent>
  </QuireDialogRoot>;
}

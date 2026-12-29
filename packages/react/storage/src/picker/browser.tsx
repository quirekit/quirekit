import { useMemo, useState } from "react";
import { projectStorageEntries, storageBreadcrumbs, storageEntryDetails, storageMessages } from "@quirekit/storage/workspace";
import { QuireBreadcrumb, QuireButton, QuireEmptyState, QuireFileIcon, QuireIcon, QuireIconButton, QuireInput, QuireListbox,
  QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui-react";
import type { PickerControls } from "../types";

/** @param props - A single live listing. @returns Breadcrumbs, folder management and accessible paged options. */
export function StorageBrowser({session, direct, locked, locale, mode, accept = []}: PickerControls) {
  const text = storageMessages(locale);
  const { current, plugin, selected, listing, isDefault, canToggleDefault } = session;
  const [folder, nameFolder] = useState<string>();
  const path = listing.path.value, entries = listing.entries.value;
  const {paths,items} = useMemo(() => projectStorageEntries(entries,accept), [entries,accept]);
  const crumbs = storageBreadcrumbs(direct ? text.files : current.value?.label ?? "", path);
  const unauthorized = listing.error.value?.code === "unauthenticated";
  const signIn = !direct && unauthorized && plugin.value?.fields.some(field => field.type === "secret");

  /** @param next - File selection or folder navigation. Direct connections retain their original single-click open behavior. */
  function activate(next: string) {
    if (locked) return;
    if (paths.get(next)?.kind === "directory") return session.show(next,true);
    session.pick(next);
    if (direct && mode === "open" && session.ready.value) void session.submit();
  }

  /** Close the naming row only after the provider has created the folder. */
  async function create() {
    if (!locked && folder?.trim() && await session.createFolder(folder)) nameFolder(undefined);
  }

  return <div className="storage-browser">
    <div className="qk-layout-row storage-browser__bar">
      <QuireBreadcrumb className="storage-browser__path" items={crumbs} maxItems={4}
        onNavigate={(item,event) => {event.preventDefault(); if (!locked) session.show(item.key,true);}}/>
      {isDefault.value !== undefined && <QuireTooltipRoot>
        <QuireTooltipTrigger asChild><span className="qk-layout-fixed">
          <QuireButton size="sm" variant="text" disabled={locked || !canToggleDefault.value}
            onClick={session.toggleDefault}>{isDefault.value ? text.clearDefault : text.setDefault}</QuireButton>
        </span></QuireTooltipTrigger>
        <QuireTooltipContent content={text.defaultHint} subjectDisabled={!canToggleDefault.value} disabledReason={text.defaultNeedsAccess}/>
      </QuireTooltipRoot>}
      {listing.connection.value?.capabilities.readOnly === false && <QuireTooltipRoot>
        <QuireTooltipTrigger asChild>
          <QuireIconButton size="sm" label={text.newFolder} disabled={locked || folder !== undefined} onClick={() => nameFolder("")}>
            <QuireIcon name="folderPlus"/>
          </QuireIconButton>
        </QuireTooltipTrigger>
        <QuireTooltipContent content={text.newFolder}/>
      </QuireTooltipRoot>}
      <QuireTooltipRoot>
        <QuireTooltipTrigger asChild>
          <QuireIconButton size="sm" label={text.refresh} busy={listing.loading.value} disabled={locked}
            onClick={() => session.show(path,true)}><QuireIcon name="refreshCw"/></QuireIconButton>
        </QuireTooltipTrigger>
        <QuireTooltipContent content={text.refresh}/>
      </QuireTooltipRoot>
      {!direct && <QuireTooltipRoot>
        <QuireTooltipTrigger asChild>
          <QuireIconButton size="sm" label={text.edit} disabled={locked} onClick={session.edit}><QuireIcon name="settings"/></QuireIconButton>
        </QuireTooltipTrigger>
        <QuireTooltipContent content={text.edit}/>
      </QuireTooltipRoot>}
    </div>
    {folder !== undefined && <div className="qk-layout-row">
      <QuireInput autoFocus value={folder} onValueChange={nameFolder} className="qk-layout-grow" aria-label={text.newFolder}
        placeholder={text.newFolder} autoComplete="off" disabled={locked} onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") {event.preventDefault(); event.stopPropagation(); nameFolder(undefined);}
          if (event.key === "Enter") {event.preventDefault(); void create();}
        }}/>
      <QuireButton variant="soft" disabled={locked || !folder.trim()} onClick={create}>{text.create}</QuireButton>
      <QuireButton variant="text" disabled={locked} onClick={() => nameFolder(undefined)}>{text.cancel}</QuireButton>
    </div>}
    {listing.error.value && !items.length ? <QuireEmptyState className="storage-browser__state" title={text.failed}
      description={text.errors[listing.error.value.code]} actions={<QuireButton variant="soft" disabled={locked}
        onClick={() => signIn ? session.edit() : session.show(path,true)}>{signIn ? text.signIn : unauthorized ? text.authorize : text.retry}</QuireButton>}/>
      : <div className="storage-browser__list" onDoubleClick={() => {
        if (!locked && selected.value && session.ready.value && !(direct && mode === "open")) void session.submit();
      }}>
        {items.length ? <QuireListbox maxHeight="none" value={selected.value ? [selected.value] : []} items={items}
          label={text.files} hideLabel density="compact" disabled={locked} onSelect={activate} renderItem={({item,disabled}) => {
            const entry = paths.get(item.value);
            return <span className={disabled ? "storage-entry storage-entry--disabled" : "storage-entry"}>
              {entry?.kind === "directory" ? <QuireIcon name="folder" size={20} className="storage-entry__icon"/> :
                <QuireFileIcon name={item.label} size={16} className="storage-entry__icon"/>}
              <span className="storage-entry__name">{item.label}</span>
              <span className="storage-entry__details qk-layout-caption">{storageEntryDetails(entry,locale)}</span>
            </span>;
          }}/> : listing.loading.value ? <p className="qk-layout-note storage-browser__state" role="status">{text.loading}</p>
          : <QuireEmptyState className="storage-browser__state" size="sm" description={text.empty}/>}
        {listing.cursor.value ? <QuireButton className="storage-browser__more" size="sm" busy={listing.loading.value}
          disabled={locked} onClick={listing.more}>{text.more}</QuireButton>
          : listing.incomplete.value && <p className="qk-layout-note">{text.incomplete}</p>}
      </div>}
  </div>;
}

import { useState } from "react";
import { projectStoragePlaces, projectStorageLocations } from "@quirekit/storage/workspace";
import { QuireButton, QuireCollapsible, QuireDialogContent, QuireDialogRoot, QuireEmptyState, QuireField, QuireIcon, QuireInput, QuireListbox,
  QuireLocaleProvider, QuireTag, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui-react";
import { Confirmation } from "../confirm";
import type { PickerControls } from "../types";
import { StorageBrowser } from "./browser";
import { ConnectionFields } from "./fields";

/** @param props - Resolved workspace, pending states and events. @returns The shared picker layout and confirmation prompts. */
export function PickerView(props: PickerControls) {
  const {locale, workspace, mode, session, locked, direct, onClose, onSelect} = props;
  const locations = projectStorageLocations(props, session.form.value, locale, session.current.value?.plugin);
  const {text, title} = locations;
  const {current, listing, ready, replacing, working, failure, fileName} = session;
  const [removing, remove] = useState(false);
  const {places,records} = projectStoragePlaces(workspace, locale, props.locationDetails);
  const form = session.form.value, existing = replacing.value;
  /** @param items - Configured providers. @returns Buttons for one provider group. */
  function locationButtons(items: typeof locations.primary) {
    return <div className="storage-locations__options">{items.map(item =>
      <QuireButton key={item.id} layout="content" className="storage-location" aria-label={item.name}
        disabled={locked || item.disabled} onClick={() => void session.chooseLocation(item.id)}>
        {item.logo ? <img className="storage-location__logo" src={item.logo} alt="" draggable={false}/> :
          <span className="storage-location__fallback" aria-hidden="true"><QuireIcon name="folder" size={24}/></span>}
        <span className="storage-location__name">
          {item.label}
          {item.disabled && <span className="storage-location__unavailable">{locations.unavailable}</span>}
        </span>
      </QuireButton>
    )}</div>;
  }
  const capabilities = listing.connection.value?.capabilities;
  const note = !capabilities ? "" : capabilities.readOnly ? text.readOnly :
    [text.guarantees[capabilities.conditionalWrite],props.saveNotice].filter(Boolean).join(locale.startsWith("zh") ? "" : " ");
  const files = <section className={direct ? "storage-picker__files qk-layout-grow" : "storage-picker__files"}>
    {!current.value ? <QuireEmptyState className="storage-picker__choose" description={text.choosePlace}/> :
      <StorageBrowser key={JSON.stringify([current.value.id,listing.path.value])} {...props}/>}
    {locations.notice && <p className="qk-layout-note storage-text">{locations.notice}</p>}
    {mode === "save" && <QuireField label={text.fileName} description={note}>{({controlProps}) =>
      <QuireInput {...controlProps} value={fileName.value} onValueChange={value => {fileName.value=value;}} disabled={locked}
        autoComplete="off" spellCheck={false}/>}</QuireField>}
  </section>;

  return <QuireLocaleProvider locale={locale.startsWith("zh") ? "zh-CN" : "en"}>
    <QuireDialogRoot open closeOnInteractOutside={false} onOpenChange={open => { if (!open && !locked) onClose(); }}>
      <QuireDialogContent as="form" title={title} size="medium" {...(locations.compact ? {width: 500} : {})}
        height={locations.compact ? "auto" : "var(--storage-picker-height, 480px)"} className="storage-picker"
        headerLeading={locations.titleLogo && <img className="storage-location__title-logo" src={locations.titleLogo} alt=""/>}
        data-qk-not-prose="" busy={locked} onSubmit={event => {event.preventDefault(); if (!locked && ready.value) void session.submit();}}
        footer={!locations.footer && !failure.value && !props.errorText ? null : <>
          {(failure.value || props.errorText) && <p className="storage-picker__error" role="alert">{failure.value || props.errorText}</p>}
          {form ? <>
            {form.record && <QuireButton className="storage-picker__remove" color="danger" variant="text" disabled={locked}
              onClick={() => remove(true)}>{text.remove}</QuireButton>}
            <QuireButton variant="soft" disabled={locked} onClick={session.back}>{locations.back ? text.back : text.cancel}</QuireButton>
            {!locations.choosing && <QuireButton type="submit" color="primary" variant="solid" busy={working.value}
              disabled={locked || !ready.value}>{locations.submit}</QuireButton>}
          </> : <>
            <QuireButton variant="soft" disabled={locked} onClick={onClose}>{text.cancel}</QuireButton>
            <QuireButton type="submit" color="primary" variant="solid" busy={locked} disabled={locked || !ready.value}>
              {mode === "open" ? text.openAction : text.saveAction}
            </QuireButton>
          </>}
        </>}>
        {form && locations.choosing ? <div className="storage-locations">
          {locations.groups.map(group => <section key={group.key} aria-label={group.title} data-locations={group.key}>
            <h3 className="storage-locations__heading">{group.title}</h3>
            {locationButtons(group.items)}
          </section>)}
          {locations.extra.length > 0 && <QuireCollapsible title={locations.more} variant="plain" size="md" disabled={locked}
            className="storage-locations__more" trigger={<span className="storage-locations__trigger">{locations.more}</span>}>
            {locationButtons(locations.extra)}
          </QuireCollapsible>}
        </div> : form ? <ConnectionFields {...props} form={form}/> : direct ? files : records.length > 0 && <div className={locations.saved ? undefined : "storage-picker__layout"}>
          <aside className={locations.saved ? "storage-saved" : "storage-picker__sidebar"}>
            <QuireListbox maxHeight="none" value={current.value ? [current.value.id] : []} items={records} label={text.connections}
              hideLabel density={locations.saved ? "regular" : "compact"} disabled={locked} onSelect={session.choose} renderItem={({item,selected}) => {
                const place = places.get(item.value);
                return <>
                  <QuireTooltipRoot placement="bottom-start" disabled={!place?.about}>
                    <QuireTooltipTrigger asChild>
                      <span className="storage-place">
                        {place?.logo && <img className="storage-place__logo" src={place.logo} alt=""/>}
                        <span className="qk-layout-row-tight">
                          <span className="qk-layout-truncate">{item.label}</span>
                          {place?.isDefault && <QuireTag className="qk-layout-fixed" size="xs" variant="subtle">{text.isDefault}</QuireTag>}
                        </span>
                        {place?.kind && <span className="qk-layout-caption qk-layout-truncate" aria-hidden="true">{place.kind}</span>}
                      </span>
                    </QuireTooltipTrigger>
                    <QuireTooltipContent content={place?.about ?? ""}/>
                  </QuireTooltipRoot>
                  <span className="storage-place__mark" aria-hidden="true">
                    {locations.saved ? <QuireIcon name="chevronRight" size={16}/> : selected && <QuireIcon name="check" size={16}/>}
                  </span>
                </>;
              }}/>
            {locations.saved ? <QuireButton size="xl" variant="soft" disabled={locked} leading={<QuireIcon name="plus"/>} onClick={session.add}>{text.add}</QuireButton> :
              <QuireButton className="storage-picker__add" size="sm" variant="text" disabled={locked} onClick={session.add}>{text.add}</QuireButton>}
          </aside>
          {!locations.saved && files}
        </div>}
      </QuireDialogContent>
    </QuireDialogRoot>
    {existing?.entry && <Confirmation title={text.replaceTitle} message={locations.replaceHint(existing)} action={text.replace}
      cancel={text.cancel} onClose={() => {replacing.value=undefined;}}
      onConfirm={() => {replacing.value=undefined; onSelect(existing);}}/>}
    {removing && <Confirmation title={text.removeTitle} message={text.removeHint} action={text.remove} cancel={text.cancel}
      onClose={() => remove(false)} onConfirm={() => {remove(false); void session.remove();}}/>}
  </QuireLocaleProvider>;
}

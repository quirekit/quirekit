import type { MdDocumentLink, MdDocumentLinkSource } from "@quirekit/md-editor";
import { invalidMdAddress, mdDocumentChoices, searchMdDocuments, type mdDestinationStatus } from "@quirekit/md-editor/controls";
import { useEffect, useState } from "react";
import { QuireCombobox, QuireField, QuireInput } from "@quirekit/ui-react";
import type { MdDialogIntent } from "@quirekit/md-editor/controls";
import { useMdControls } from "../controls/context";

/** @param draft - Initial destination, omitted when inserting from the mobile directory. @returns Local editable fields. */
export function useDestination(draft?:MdDialogIntent) {
  const [url,setUrl] = useState(draft?.url ?? ""), [label,setLabel] = useState(draft?.label ?? ""), [title,setTitle] = useState(draft?.title ?? "");
  return {url,setUrl,label,setLabel,title,setTitle};
}

/** @param props - Current field bindings. @returns The image or hyperlink fields for both presentation modes. */
export function DestinationFields({value,draft,addressId,status}: {
  value:ReturnType<typeof useDestination>; draft?:MdDialogIntent; addressId?:string; status?:ReturnType<typeof mdDestinationStatus>;
}) {
  const {text,documents} = useMdControls(), image = !draft || draft.kind === "image";
  const {url,label,title,setUrl,setLabel,setTitle} = value;
  const invalidUrl = status?.invalidUrl ?? invalidMdAddress(url,image);
  const invalidLabel = status?.invalidLabel ?? false;
  return <div className="flex flex-col gap-qk-surface-compact">
    {documents && !image && <DocumentChoice source={documents} editable={draft?.editableLabel !== false} value={value}/>}
    <QuireField {...(addressId && {controlId:addressId})} label={text.url} width="100%" required invalid={invalidUrl} errorText={text.invalidUrl}>{({controlProps}) =>
      <QuireInput {...controlProps} value={url} onValueChange={setUrl} inputMode="url" autoComplete="off" autoCapitalize="off"
        spellCheck={false} size="md" placeholder={text.addressPlaceholder} width="100%" data-md-destination=""/>}
    </QuireField>
    {draft?.editableLabel !== false
      ? <QuireField label={image ? text.alt : text.linkText} width="100%" invalid={invalidLabel} errorText={text.linkTextRequired}>{({controlProps}) =>
        <QuireInput {...controlProps} value={label} onValueChange={setLabel} size="md" width="100%" placeholder={image ? text.altPlaceholder : text.linkTextPlaceholder}/>}
      </QuireField>
      : <p className="m-0 qk-type-helper text-qk-text-secondary">{draft.existing ? text.preserveLinkText : text.linkSelection}</p>}
    <QuireField label={text.optionalTitle} width="100%">{({controlProps}) =>
      <QuireInput {...controlProps} value={title} onValueChange={setTitle} size="md" width="100%" placeholder={text.titlePlaceholder}/>}
    </QuireField>
  </div>;
}

/** @param props - Host catalog and the current author's draft. @returns Cancellable document search inside the existing link task. */
function DocumentChoice({source,editable,value}:{source:MdDocumentLinkSource;editable:boolean;value:ReturnType<typeof useDestination>}) {
  const {text} = useMdControls(), [query,setQuery] = useState(""), [chosen,setChosen] = useState<string | null>(null);
  const [results,setResults] = useState<readonly MdDocumentLink[]>([]), [busy,searching] = useState(false);
  useEffect(() => searchMdDocuments(source,query,found => {
    searching(!found);
    if (found) setResults(found);
  }),[source,query]);
  const choices = mdDocumentChoices(results);
  /** @param id - Selected document identity, or undefined for a cleared search. */
  function select(id:string | undefined):void {
    setChosen(id ?? null);
    const draft = choices.select(id,editable ? value.label : undefined);
    if (!draft) return;
    value.setUrl(draft.url);
    if (draft.label !== undefined) value.setLabel(draft.label);
  }
  return <QuireField label={text.documentLink} width="100%">{({controlProps}) =>
    <QuireCombobox {...controlProps} inputValue={query} onInputValueChange={setQuery} value={chosen} label={text.documentLink}
      placeholder={text.searchDocuments} items={choices.items} filter="none" loading={busy} openOnClick width="100%"
      onValueChange={select} loadingContent={text.loadingDocuments} empty={text.noDocuments}/>}
  </QuireField>;
}

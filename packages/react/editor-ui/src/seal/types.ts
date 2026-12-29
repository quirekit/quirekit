import type { SealLibraryItem, SealStroke } from "@quirekit/seal";
import type { EditorSealBindingState, EditorSealDraft, EditorSealLibraryAction, EditorSealLibraryDraft,
  EditorSealPlacementListItem, EditorSignatureFont, EditorSignatureReviewEntry, EditorSignatureReviewOverview } from "@quirekit/editor-ui/controls";
import type { HTMLAttributes, ReactNode } from "react";

/** Current draft and preview inputs. */
export interface SealFormProps {
  /** Current immutable appearance. */
  value: EditorSealDraft;
  /** Host interface language. */
  locale: string;
  /** Controlled draft update. */
  onChange: (value:EditorSealDraft) => void;
  /** Optional attributes on the portaled preset menu. */
  popupAttributes?: HTMLAttributes<HTMLDivElement>;
}
/** Strokes use the same physical scale as saved signatures. */
export type PadProps = { value:readonly SealStroke[]; color:string; label:string; disabled?:boolean; onChange:(value:readonly SealStroke[])=>void };
/** Host persists each new or edited appearance. */
export type SealDialogProps = {
  /** Ownership markers for the editor draft and its pickers. */
  popupAttributes?: Record<`data-${string}`, string>;
  open:boolean; kind:"seal"|"signature"; locale:string; ownerDocument?:Document; item?:SealLibraryItem;
  fonts?:readonly EditorSignatureFont[]; saveItem:(draft:EditorSealLibraryDraft)=>Promise<void>;
  onOpenChange:(open:boolean)=>void; onSaved?:(draft:EditorSealLibraryDraft,notice:string)=>void;
};
/** Appearance listing and host commands. */
export type LibraryProps = {
  items:readonly SealLibraryItem[]; locale:string; selected?:string; dragType?:string; controls?:ReactNode;
  describe?:(item:SealLibraryItem)=>string|undefined; itemActions?:(item:SealLibraryItem)=>readonly EditorSealLibraryAction[];
  onPick:(item:SealLibraryItem)=>void; onCreate:(kind:SealLibraryItem["kind"])=>void;
  onEdit?:(item:SealLibraryItem)=>void; onRemove?:(item:SealLibraryItem)=>void; onAction?:(item:SealLibraryItem,value:string)=>void;
};
/** All certificate facts and actions originate at the host. */
export type BindingProps = EditorSealBindingState & {
  locale?:string; disabled?:boolean; canBind?:boolean; canUnbind?:boolean; onBind:()=>void; onUnbind:()=>void;
};
/** List of assigned appearances. */
export type PlacementsProps = {
  locale?:string; items:readonly EditorSealPlacementListItem[]; selected?:string; empty:string; disabled?:boolean;
  onPick:(id:string)=>void; onRemove?:(id:string)=>void; actions?:(item:EditorSealPlacementListItem)=>ReactNode;
};
/** Display the signed document owner's evidence. */
export type ReviewProps = {
  locale?:string | undefined; entries:readonly EditorSignatureReviewEntry[]; active?:number | undefined;
  overview?:EditorSignatureReviewOverview | undefined;
  emptyTitle?:string | undefined; emptyDescription?:string | undefined; onSelect:(index:number|undefined)=>void;
  /** Thumbnail for a row, populated lazily by the document reader. */
  appearance?:(index:number)=>ReactNode;
  /** Host commands alongside the conclusion. */
  actions?:(index:number)=>ReactNode;
  /** Host evidence before one group of labelled facts. */
  beforeFacts?:(index:number,group:number)=>ReactNode;
};

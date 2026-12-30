import {useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {QuireButton,QuireInput,QuireDialogContent,QuireDialogRoot,QuireIcon,QuireIconButton} from "@quirekit/ui-react";
import {createWhiteboardFiles,initialFiles,bookMessages,bookWarning,visibleBooks,bookActions,
 type FilesHost,type WhiteboardEditor,type FilePage} from "@quirekit/whiteboard-editor/controls";

/** React owns input, focus, portals and the single mounted chapter.
 * @param props - Host binding and page outlet. @returns File list or active drawing. */
export function BookShelf(props:Omit<FilesHost,"changed"|"owner">&{children:(page:FilePage,ready:(editor:WhiteboardEditor)=>void,change:()=>void)=>ReactNode}){
 const offset=useRef(0),returned=useRef(""),restore=useRef(false);
 const root=useRef<HTMLElement>(null),input=useRef<HTMLInputElement>(null);
 const [state,changed]=useState(()=>initialFiles()),[name,setName]=useState(""),[jump,setJump]=useState("");
 const [session,bind]=useState<ReturnType<typeof createWhiteboardFiles>>();
 const text=bookMessages(props.locale),rows=visibleBooks(state),{page,current,question}=state;
 useLayoutEffect(()=>{
   root.current!.focus();
   const live=createWhiteboardFiles({...props,owner:root.current!.ownerDocument,changed});
   bind(live);
   return live.close;
 },[props.options.namespace,props.options.access,props.source]);
 useLayoutEffect(()=>{setName(question?.name??"");},[question]);
 useLayoutEffect(()=>{setJump(page?String(page.index+1):"");if(page)restore.current=true;},[page]);
 useLayoutEffect(()=>{if(!page&&!state.busy&&restore.current){
  restore.current=false;
  const catalog=root.current?.querySelector(".qk-books__catalog");
  if(catalog)catalog.scrollTop=offset.current;
  const match=Array.from(catalog?.querySelectorAll<HTMLButtonElement>("[data-passage]")??[]).find(node=>node.dataset.location===returned.current);
  (match??root.current)?.focus({preventScroll:true});
 }},[page,state.busy]);
 /** Send valid page numbers to the same command as the arrow keys. */
 function go():void {
   const n=Number(jump);
   if(Number.isInteger(n)&&n>=1&&n<=(current?.pages.length??0))void session?.move(n-1);
   setJump(String((page?.index??0)+1));
 }
 return <section ref={root} className="qk-books qk-scrollbars" role="dialog" aria-modal="true" aria-label={text.title} aria-busy={state.busy}
  lang={props.locale} tabIndex={-1} onKeyDown={event=>{
   if(event.defaultPrevented||event.nativeEvent.isComposing||question)return;
   if(!page&&event.key==="Escape")session?.back();
   if(page&&(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="s"){event.preventDefault();void session?.move("save");}
  }}>
 {session&&<>
  <header className="qk-books__top">
   <QuireIconButton variant="ghost" label={page?text.back:text.close} disabled={state.busy} onClick={session.back}><QuireIcon name="arrowLeft"/></QuireIconButton>
   <h2 title={current?.title}>{current?.title??text.title}</h2>
   {page&&<>
    <span role="status" className="qk-books__status">{text[state.status]}</span>
    <QuireButton variant="solid" color="primary" disabled={state.busy||!state.ready} onClick={()=>void session.move("save")}>{text.save}</QuireButton>
   </>}
  </header>
  {state.error&&!question&&<div className="qk-books__error" role="alert">{state.error}
   {!page&&<QuireButton variant="outline" onClick={()=>void session.refresh()}>{text.refresh}</QuireButton>}
   {page&&<>
    <QuireButton variant="outline" onClick={()=>session.ask("rescue")}>{text.rescue}</QuireButton>
    <QuireButton variant="ghost" onClick={()=>session.ask("leave")}>{text.leave}</QuireButton>
   </>}
  </div>}
  {page&&current?<><div className="qk-books__canvas" inert={state.switching} data-page={page.index+1} data-ready={state.ready}>
     {props.children(page,editor=>session.ready(page.key,editor),()=>session.change(page.key))}
    </div>
    <form className="qk-books__pager" onSubmit={event=>{event.preventDefault();go();}}>
     {page.info.title&&<span title={page.info.title}>{page.info.title}</span>}
     <QuireIconButton label={text.prev} variant="ghost" disabled={state.busy||page.index===0}
      onClick={()=>void session.move(page.index-1)}><QuireIcon name="chevronLeft"/></QuireIconButton>
     <QuireInput width="64px" inputMode="numeric" value={jump} onValueChange={setJump} aria-label={text.jump} maxLength={4} onFocus={event=>event.currentTarget.select()}/>
     <span>/ {current.pages.length}</span>
     <QuireIconButton label={text.next} variant="ghost" disabled={state.busy||page.index+1>=current.pages.length}
       onClick={()=>void session.move(page.index+1)}><QuireIcon name="chevronRight"/></QuireIconButton>
     <QuireIconButton variant="outline" label={text.add} disabled={state.busy||current.pages.length>=2048}
       onClick={()=>void session.move("add")}><QuireIcon name="plus"/></QuireIconButton>
    </form>
   </>:<div className="qk-books__catalog" onScroll={e=>{offset.current=e.currentTarget.scrollTop;}}>
    <div className="qk-books__body">
     <div className="qk-books__actions">
      <QuireButton variant="solid" color="primary" disabled={state.busy} onClick={()=>session.ask("new")}>{text.new}</QuireButton>
      <QuireButton variant="outline" disabled={state.busy} onClick={()=>session.ask("snapshot")}>{text.snapshot}</QuireButton>
      <QuireButton variant="outline" disabled={state.busy} onClick={()=>input.current?.click()}>{text.import}</QuireButton>
      <input type="file" hidden ref={input} accept=".qbook,.qboard,.excalidraw,.json" onChange={event=>{
        const field=event.currentTarget,file=field.files?.[0];field.value="";
        if(file)void session.importFile(file);
      }}/>
     </div>
     <p>{text.local}</p>
     <QuireInput width="100%" type="search" aria-label={text.find} placeholder={text.find} value={state.filter} onValueChange={session.filter}/>
     {state.search.hits.length>0&&<>
      <h3>{text.results}</h3>
      {state.search.hits.map(hit=><article key={hit.book+":"+hit.index+":"+hit.row} className="qk-books__row">
       <button type="button" className="qk-books__file" data-passage={hit.origin} data-location={hit.book+":"+hit.page+":"+hit.row} disabled={state.busy} onClick={()=>{returned.current=hit.book+":"+hit.page+":"+hit.row;void session.locate(hit);}}>
        {hit.preview?.startsWith("data:image/png;base64,")&&<img src={hit.preview} alt=""/>}
        <span><strong>{hit.entry.title}</strong><small>{text.location(hit)}</small><span>{hit.excerpt}</span></span>
       </button>
       {(hit.origin==="ink"||hit.origin==="corrected")&&<QuireButton variant="ghost" disabled={state.busy} onClick={()=>session.correct(hit)}>{text.correct}</QuireButton>}
      </article>)}
      {state.search.more&&<QuireButton variant="outline" onClick={session.more}>{text.loadMore}</QuireButton>}
     </>}
     {(rows.length>0||!state.search.hits.length)&&<h3>{state.filter?text.documents:text.recent}</h3>}
     {state.unreadable&&<p role="alert">{text.warning}</p>}
     {!rows.length&&!state.busy&&!state.search.hits.length&&<p>{state.filter?text.none:text.empty}</p>}
     {rows.map(row=><article key={row.id} className="qk-books__row">
      <button type="button" className="qk-books__file" disabled={state.busy} onClick={()=>session.ask("open",row)}>
       <QuireIcon name="whiteboard" size={20}/>
       <span><strong title={row.title}>{row.title}</strong>
        <small>{text.count(row.pages.length)} · {text.date(row.updated)} · {row.id.slice(0,8)} {row.draft&&<b>{text.draftHint}</b>}</small>
        {!row.draft&&<small data-index={state.search.status.get(row.id)?.phase}>{text.state(state.search.status.get(row.id))}</small>}
       </span>
      </button>
      <QuireIconButton variant="ghost" label={text.more} aria-expanded={state.expanded===row.id} onClick={()=>session.toggle(row.id)}><QuireIcon name="moreHorizontal"/></QuireIconButton>
      {state.expanded===row.id&&<div className="qk-books__actions">
       {bookActions(row,state.search).map(action=><QuireButton key={action} variant="ghost" color={action==="remove"?"danger":"neutral"}
         disabled={state.busy} onClick={()=>session.ask(action,row)}>{text[action]}</QuireButton>)}
      </div>}
     </article>)}
    </div>
   </div>}
   {question&&<QuireDialogRoot open closeOnInteractOutside={false} onOpenChange={open=>{if(!open&&!state.busy)session.cancel();}}>
    <QuireDialogContent className="qk-whiteboard-overlay" title={text[question.action]} size="mini" height="auto"
     footer={<>
      <QuireButton variant="ghost" disabled={state.busy} onClick={session.cancel}>{text.cancel}</QuireButton>
      <QuireButton variant="solid" color={["remove","discard","leave","clear"].includes(question.action)?"danger":"primary"}
       disabled={state.busy||question.name!==undefined&&!name.trim()} onClick={()=>void session.confirm(name)}>{text[question.action]}</QuireButton>
     </>}>
     {question.name!==undefined?<form onSubmit={event=>{event.preventDefault();void session.confirm(name);}}>
      <QuireInput width="100%" value={name} onValueChange={setName} aria-label={question.hit?text.correction:text.name} maxLength={question.hit?2000:240} autoFocus onFocus={event=>event.currentTarget.select()}/>
      {question.hit&&<p>{text.correctHint}</p>}
     </form>:<p className="qk-books__warning">{question.entry?.title} · {bookWarning(question.action,props.locale)}</p>}
     {state.error&&<p role="alert">{state.error}</p>}
    </QuireDialogContent>
   </QuireDialogRoot>}
 </>}
 </section>;
}

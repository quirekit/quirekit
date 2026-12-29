import { expect, it } from "vitest";
import { createBlockEditor } from "../../index";
import { createBlockWebDraft } from "./web";

it("discards stale URL lookups and protects manual edits from late metadata", async () => {
  const pending: { signal: AbortSignal; finish: (value: { title: string; description: string }) => void }[] = [];
  const instance = createBlockEditor({ preset: { richContent: {
    resolveWebCard: (_,signal) => new Promise(finish => pending.push({signal,finish})),
  } } });
  try {
    const { editor } = instance;
    const draft = createBlockWebDraft(editor,{doc:editor.state.doc,kind:"webCard",range:{from:1,to:1}});
    const detach = draft.subscribe(() => {});
    draft.update({url:"javascript:alert(1)"});
    await draft.resolve!();
    expect(pending).toHaveLength(0);
    expect(draft.content()).toBeUndefined();

    draft.update({url:"https://one.example"});
    const old = draft.resolve!();
    draft.update({url:"https://two.example"});
    const active = draft.resolve!();
    expect(pending[0]!.signal.aborted).toBe(true);
    pending[0]!.finish({title:"Old",description:"Old"});
    await old;
    expect(draft.read()).toMatchObject({title:"",busy:true});
    expect(draft.content()).toBeUndefined();
    draft.update({title:"Manual"});
    pending[1]!.finish({title:"New",description:"New"});
    await active;
    expect(draft.read()).toMatchObject({title:"Manual",description:"New",busy:false});
    expect(draft.content()?.[0]).toMatchObject({type:"webCard",attrs:{title:"Manual",description:"New"}});

    const closed = draft.resolve!();
    detach();
    expect(pending[2]!.signal.aborted).toBe(true);
    pending[2]!.finish({title:"Too late",description:"Too late"});
    await closed;
    expect(draft.read()).toMatchObject({title:"Manual",description:"New",busy:false});
  } finally {
    instance.destroy();
  }
});

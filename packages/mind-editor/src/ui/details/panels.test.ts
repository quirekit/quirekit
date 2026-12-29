import { expect, it, vi } from "vitest";
import { mindTopicFields } from "./fields";
import { mindPanelTarget, openMindTopicLink } from "./panels";

const selected = { selectedId:"root", selectedCount:1, busy:false, composing:false, readOnly:false };

it("lets the same field receive repeated focus requests without inventing a separate panel", () => {
  const first = mindPanelTarget(selected,null,"detail:note");
  const again = mindPanelTarget(selected,"details","detail:note");
  expect(first).toEqual({name:"details",request:{field:"note",topicId:"root"}});
  expect(again).toEqual(first);
  expect(again).not.toBe(first);
  expect(mindPanelTarget(selected,"details","details")).toBeNull();
  expect(mindPanelTarget(selected,"details","details",true)).toEqual({name:"details"});
  expect(mindPanelTarget(selected,null,"detail:flag")).toEqual({name:"markers"});
  expect(mindPanelTarget(selected,null,"detail:unregistered")).toBeUndefined();
  expect(mindPanelTarget(selected,null,"insertSibling")).toBeUndefined();
});

it("rejects field activation without one idle writable target", () => {
  for (const patch of [{readOnly:true},{busy:true},{composing:true},{selectedId:null},{selectedCount:2}]) {
    expect(mindPanelTarget({...selected,...patch},"format","detail:image")).toBe(false);
  }
});

it("keeps explicit clears distinct from fields never changed in the draft", () => {
  const details = {link:"https://example.org",note:"keep",kind:"article",labels:["work"],ref:"x",props:{title:"example"}};
  expect(mindTopicFields(details,{})).toMatchObject({advanced:true,kind:"article",properties:"title=example"});
  expect(mindTopicFields(details,{link:null,kind:null,ref:null,labels:null,props:null})).toEqual({
    note:"keep",link:"",kind:"",reference:"none",labels:[],properties:"",advanced:false
  });
});

it("opens only a valid explicit link in its mounted browsing context", () => {
  const open = vi.fn(), owner = {defaultView:{open}} as unknown as Document;
  expect(() => openMindTopicLink(owner,"broken address")).toThrow();
  expect(open).not.toHaveBeenCalled();
  openMindTopicLink(owner,"mailto:hello@example.org");
  expect(open).toHaveBeenCalledWith("mailto:hello@example.org","_blank","noopener,noreferrer");
});

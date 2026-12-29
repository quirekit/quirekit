import { expect, it, vi } from "vitest";
import { createFlowchartNode } from "@quirekit/flowchart";
import { bindFlowMembers, createFlowMembers, flowMemberControls } from "./members";

it("tracks reordered entity rows by draft identity and saves only the portable fields", () => {
  const node = createFlowchartNode("one", "er-entity", {x:0,y:0}, "Order");
  let draft = createFlowMembers(node);
  const actions = bindFlowMembers(draft, next => { draft = next; });
  const apply = vi.fn(), close = vi.fn();
  actions.add();
  const last = draft.fields.at(-1)!;
  actions.field(last.localId, { name:"   " });
  expect(flowMemberControls(draft, "en").disabled).toBe(true);
  actions.save(apply,close);
  expect(close).not.toHaveBeenCalled();
  actions.move(last.localId,-1);
  actions.field(last.localId,{ name:"order_id", key:"foreign" });
  expect(draft.fields.at(-2)?.name).toBe("order_id");
  actions.save(apply,close);
  expect(apply.mock.calls[0]![0].entity.fields.at(-2)).toEqual({ name:"order_id", key:"foreign", type:"" });
  actions.remove(last.localId);
  actions.add();
  expect(draft.fields.at(-1)?.localId).not.toBe(last.localId);
});

it("keeps UML visibility, CRLF normalization and line limits independent of the rendering host", () => {
  let draft = createFlowMembers(createFlowchartNode("one","uml-class",{x:0,y:0},"Order"));
  const actions = bindFlowMembers(draft, next => { draft = next; });
  const apply = vi.fn(), close = vi.fn();
  for (const attributes of ["-id\t:int","x".repeat(301),"x\n".repeat(100)]) {
    actions.update({ attributes });
    actions.save(apply,close);
    expect(apply).not.toHaveBeenCalled();
  }
  actions.update({ composing:true, attributes:"- id: int\r\n+ name", operations:"" });
  actions.save(apply,close);
  expect(close).not.toHaveBeenCalled();
  actions.update({ composing:false });
  actions.save(apply,close);
  expect(apply).toHaveBeenCalledExactlyOnceWith({text:"Order",uml:{attributes:["- id: int","+ name"],operations:[]}});
});

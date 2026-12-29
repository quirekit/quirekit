import { expect, it } from "vitest";
import { createWhiteboardDocument, type WhiteboardSceneRenderer } from "@quirekit/whiteboard";
import { createProposal } from "./proposal";
import type { WhiteboardProposal } from "./types";

const render: WhiteboardSceneRenderer = async scene => ({
  scene,
  preview: {
    dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=",
    width: 1,
    height: 1
  }
});
it("isolates native model edits until the reviewed page is accepted", async () => {
  const scene = createWhiteboardDocument("page").scene;
  let preview: WhiteboardProposal | undefined;
  const task = createProposal({ id: "page", title: "本页", scene }, render, value => {
    preview = value;
  });
  const sdk = task.createDocument();
  try {
    expect(sdk.instructions()).toContain("updateWhiteboard");
    const requestId = sdk.captureRequest().id;
    const read = await sdk.invoke({ requestId, operationId: "read", toolName: "document_read", input: {} });
    const content = (read.value as { text: string }).text;
    expect(content).toContain("本页");
    const block = /\[(b\d+)\][^\n]*白板/u.exec(content)?.[1];
    expect(block).toBeTruthy();
    const result = await sdk.invoke({
      requestId,
      operationId: "draw",
      toolName: "document_edit",
      input: {
        operations: [
          {
            op: "updateWhiteboard",
            block,
            params: {
              id: "page",
              revision: 0,
              nodes: [
                { id: "a", label: "选题" },
                { id: "b", label: "发布" }
              ],
              edges: [{ id: "ab", from: "a", to: "b" }]
            }
          }
        ]
      }
    });
    expect(result.summary).toContain("Applied 1 operation");
    expect(preview?.scene.elements.some(item => item.text === "选题")).toBe(true);
    expect(preview?.newPage).toBe(false);
    expect(scene.elements).toHaveLength(0);
  } finally {
    sdk.destroy();
    task.destroy();
  }
});

it("lists self-described commands, reads logical objects and returns the current image directly on a visual read", async () => {
  const scene = createWhiteboardDocument("page").scene;
  const pictures: string[] = [];
  const task = createProposal(
    { id: "page", title: "本页", scene },
    async input => {
      const result = await render(input);
      pictures.push(result.preview.dataUrl);
      return result;
    },
    () => {}
  );
  const sdk = task.createDocument();
  try {
    const requestId = sdk.captureRequest().id;
    const invoke = (operationId: string, toolName: string, input: Record<string, unknown>) =>
      sdk.invoke({ requestId, operationId, toolName, input });
    const commands = await invoke("list", "document_help", { names: [] });
    expect(commands.value).toContain("updateWhiteboard");
    expect((await invoke("schema", "document_help", { names: ["updateWhiteboard"] })).value).toContain("noteStyle");
    const read = await invoke("read", "document_read", {});
    const block = /\[(b\d+)\][^\n]*白板/u.exec((read.value as { text: string }).text)?.[1];
    expect(block).toBeTruthy();
    const write = await invoke("edit", "document_edit", {
      operations: [
        {
          op: "updateWhiteboard",
          block,
          params: {
            id: "page",
            revision: 0,
            nodes: [{ id: "n", noteStyle: "tape", label: "想法", fontSize: 27 }]
          }
        }
      ]
    });
    expect(write.summary).toContain("Applied 1 operation");
    const items = await invoke("items", "document_read", { items: { block, ids: ["n"] } });
    expect(JSON.stringify(items.value)).toContain("tape");
    expect(JSON.stringify(items.value)).toContain("27");
    const before = pictures.length;
    const picture = await invoke("look", "page_look", { page: 1 });
    expect(pictures).toHaveLength(before + 1);
    expect(picture.images).toEqual([{ mimeType: "image/png", data: pictures.at(-1)!.split(",")[1] }]);
    await expect(invoke("sibling", "page_look", { page: 2 })).rejects.toThrow();
    expect(pictures).toHaveLength(before + 1);
  } finally {
    sdk.destroy();
    task.destroy();
  }
});

it("quotes only live logical objects and pins selection to the send, even if the next click changes it", async () => {
  const { editWhiteboardScene } = await import("@quirekit/whiteboard");
  const scene = editWhiteboardScene(createWhiteboardDocument("page").scene, {
    nodes: [
      { id: "a", noteStyle: "tape", label: "三明治和橘子" },
      { id: "b", label: "集合地点" }
    ]
  });
  let ids = scene.elements.slice(0, 3).map(item => String(item.id));
  const listeners = new Set<() => void>();
  const views: (typeof scene)[] = [];
  const task = createProposal(
    { id: "page", title: "野餐", scene },
    async input => {
      views.push(input);
      return render(input);
    },
    () => {},
    {
      read: () => ids,
      subscribe: listener => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      }
    }
  );
  const sdk = task.createDocument();
  try {
    const feed = sdk.selectionReference!;
    const observed: string[] = [];
    const off = feed.subscribe(() => observed.push(feed.read()?.excerpt ?? ""));
    expect(feed.read()?.excerpt).toContain("三明治和橘子");
    const first = sdk.captureRequest().id;
    expect(sdk.describeRequest?.(first)?.split("<selection>").at(-1)).toContain("三明治和橘子");
    ids = scene.elements.map(e => String(e.id));
    listeners.forEach(fn => fn());
    expect(observed.at(-1)).toContain("集合地点");
    const second = sdk.captureRequest().id;
    ids = [];
    listeners.forEach(fn => fn());
    expect(feed.read()).toBeNull();
    const third = sdk.captureRequest().id;
    const selected = async (requestId: string) =>
      (await sdk.invoke({ requestId, operationId: "read-" + requestId, toolName: "document_read", input: { selection: {} } })).summary;
    const one = await selected(first);
    expect(one).toContain("三明治和橘子");
    expect(one).not.toContain("集合地点");
    expect(one).not.toContain("noteTape");
    expect(one).not.toContain("\uFFFC");
    const two = await selected(second);
    expect(two).toContain("三明治和橘子");
    expect(two).toContain("集合地点");
    expect(await selected(third)).toContain("Nothing was selected");
    const look = (requestId: string) =>
      sdk.invoke({ requestId, operationId: "look-" + requestId, toolName: "page_look", input: { page: 1 } });
    const image = await look(first);
    expect(image.images?.[0]?.mimeType).toBe("image/png");
    expect(image.summary).toMatch(/selection/i);
    expect(views[0]!.elements).toHaveLength(3);
    expect(views[0]!.elements.map(item => item.text)).toContain("三明治和橘子");
    expect(JSON.stringify(views[0])).not.toContain("集合地点");
    await look(second);
    expect(views[1]!.elements.map(item => item.text)).toContain("集合地点");
    await look(third);
    expect(views[2]!.elements).toHaveLength(scene.elements.length);
    ids = ["missing"];
    await expect(look(sdk.captureRequest().id)).rejects.toThrow();
    expect(views).toHaveLength(3);
    off();
    expect(listeners.size).toBe(0);
  } finally {
    sdk.destroy();
    task.destroy();
  }
});

it("refreshes changed artwork while idle and defers a page switch until a request ends", async () => {
  const { editWhiteboardScene } = await import("@quirekit/whiteboard");
  const original = { id: "a", title: "A", scene: createWhiteboardDocument("a").scene };
  const edited = { ...original, scene: editWhiteboardScene(original.scene, { nodes: [{ id: "post", label: "便签一" }] }) };
  const other = { id: "b", title: "B", scene: editWhiteboardScene(original.scene, { nodes: [{ id: "post", label: "便签二" }] }) };
  const proposals: WhiteboardProposal[] = [];
  const task = createProposal(
    original,
    render,
    value => {
      if (value) proposals.push(value);
    },
    {
      read: () => ["post"],
      subscribe: () => () => {}
    }
  );
  const sdk = task.createDocument();
  try {
    expect(sdk.selectionReference!.read()).toBeNull();
    task.refresh(() => edited);
    expect(sdk.selectionReference!.read()?.excerpt).toBe("便签一");
    const first = sdk.captureRequest();
    task.refresh(() => other);
    expect(sdk.selectionReference!.read()?.excerpt).toBe("便签一");
    sdk.releaseRequest(first.id);
    expect(sdk.selectionReference!.read()?.excerpt).toBe("便签二");
    expect(proposals).toHaveLength(0);
  } finally {
    sdk.destroy();
    task.destroy();
  }
});

it("keeps a new proposal in its own page slot for reads and screenshots", async () => {
  let preview: WhiteboardProposal | undefined;
  const viewed: string[][] = [];
  const base = createWhiteboardDocument("original").scene;
  const task = createProposal({id:"original", title:"原稿", scene:base}, async scene => {
    viewed.push(scene.elements.map(item => String(item.text ?? "")));
    return render(scene);
  }, value => { preview = value; });
  const sdk = task.createDocument();
  const requestId = sdk.captureRequest().id;
  try {
    const read = await sdk.invoke({ requestId, operationId:"read", toolName:"document_read", input:{} });
    const block = /\[(b\d+)\][^\n]*白板/u.exec((read.value as {text:string}).text)?.[1];
    const result = await sdk.invoke({ requestId, operationId:"poster", toolName:"document_edit",
      input:{operations:[{op:"insertWhiteboard", block, params:{title:"宣传页",nodes:[{id:"poster",label:"独立海报"}]}}]} });
    expect(result.summary).toContain("Applied 1 operation");
    await sdk.invoke({requestId,operationId:"look2",toolName:"page_look",input:{page:2}});
    expect(viewed.at(-1)).toContain("独立海报");
    await sdk.invoke({requestId,operationId:"look1",toolName:"page_look",input:{page:1}});
    expect(viewed.at(-1)).not.toContain("独立海报");
    expect(preview).toMatchObject({operationId:"poster",title:"宣传页"});
    await expect(sdk.invoke({requestId,operationId:"look3",toolName:"page_look",input:{page:3}})).rejects.toThrow();
  } finally {
    sdk.destroy();
    task.destroy();
  }
});

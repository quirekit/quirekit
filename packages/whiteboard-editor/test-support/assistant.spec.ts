import { expect, test } from "@playwright/test";
import { fileURLToPath } from "node:url";

test("a visual read automatically returns only the 14 selected parts, even over unrelated ink", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas");
  const root = "/@fs" + fileURLToPath(new URL("../../", import.meta.url));
  await canvas.evaluate(async (_, base) => {
    const source = base + "whiteboard/src/index.ts";
    const { createWhiteboardDocument, createWhiteboardElement } = await import(/* @vite-ignore */ source);
    const runtime = window.whiteboardDemo!;
    const scene = createWhiteboardDocument("picture").scene;
    // A crop of the full drawing would still leave red pixels between the two rows.
    const elements = [
      { ...createWhiteboardElement("behind", "rectangle"), x: -320, y: -170, width: 640, height: 340, backgroundColor: "#ff0000" },
      ...Array.from({ length: 14 }, (_, i) => ({
        ...createWhiteboardElement("part" + i, "rectangle"),
        x: (i % 7) * 23,
        y: Math.floor(i / 7) * 32,
        width: 18,
        height: 18,
        backgroundColor: "#0000ff",
        groupIds: ["blue"]
      }))
    ];
    await runtime.importScene(JSON.stringify({ ...scene, elements }));
    runtime.restoreViewport!({ point: { x: 9, y: 9 }, k: 1 });
  }, root);
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!().length)).toBe(14);
  const results = await page.evaluate(async base => {
    const url = base + "whiteboard-editor/src/assistant/task.ts";
    const { createWhiteboardAssistant } = await import(/* @vite-ignore */ url);
    const task = await createWhiteboardAssistant(window.whiteboardDemo!, document, () => {});
    const sdk = task.createDocument();
    const { id } = sdk.captureRequest();
    try {
      const result = await sdk.invoke({ requestId: id, operationId: "read-image", toolName: "page_look", input: { page: 1 } });
      const image = new Image();
      image.src = "data:image/png;base64," + result.images[0].data;
      await image.decode();
      const view = document.createElement("canvas");
      view.width = image.width;
      view.height = image.height;
      const ctx = view.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
      let red = 0,
        blue = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i]! > 230 && pixels[i + 2]! < 30) red++;
        if (pixels[i]! < 30 && pixels[i + 2]! > 230) blue++;
      }
      return { red, blue, ratio: image.width / image.height };
    } finally {
      sdk.releaseRequest(id);
      sdk.destroy();
      task.destroy();
    }
  }, root);
  expect(results.red).toBe(0);
  expect(results.blue).toBeGreaterThan(10000);
  expect(results.ratio).toBeCloseTo((156 + 48) / (50 + 48), 2);
});

test("a private board edit adds its review action to the originating answer only", async ({page}) => {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas");
  const root = "/@fs" + fileURLToPath(new URL("../../", import.meta.url));
  await canvas.evaluate(async (_, base) => {
    const { createWhiteboardAssistant } = await import(/* @vite-ignore */ base+"whiteboard-editor/src/assistant/task.ts");
    const { createAiChatController } = await import(/* @vite-ignore */ base+"ai/chat/src/session/index.ts");
    const { mountAiChatWorkspace } = await import(/* @vite-ignore */ base+"ai/chat/src/mount/mount.ts");
    const { defaultTheme } = await import(/* @vite-ignore */ base+"ui/src/index.ts");
    const runtime = window.whiteboardDemo!;
    const element = document.createElement("div");
    const apply = document.createElement("button");
    apply.textContent = "确认本次草稿";
    element.append(apply);
    const assistant = await createWhiteboardAssistant(runtime,document,(draft?: {operationId:string}) => {
      if (!draft) return;
      mount.update({ ...options, operationResult: {operationId:draft.operationId,element} });
      apply.onclick=()=> { if (assistant.apply(draft)) mount.element.remove(); };
    });
    // A deterministic local responder uses the real document SDK. No external service or credentials.
    const sdk = assistant.createDocument();
    const controller = createAiChatController({
      document:sdk,primaryModel:{id:"test",label:"Local",provider:"Fixture",capabilities:{vision:true}},
      responder:{reset(){},destroy(){},async respond({requestId}:{requestId:string}) {
        const read = await sdk.invoke({requestId,operationId:"read",toolName:"document_read",input:{}});
        const block = /\[(b\d+)\][^\n]*白板/u.exec(read.value.text)?.[1];
        await sdk.invoke({requestId,operationId:"draft",toolName:"document_edit",input:{
          operations:[{op:"insertWhiteboard",block,params:{title:"确认稿",nodes:[{id:"art",label:"测试卡片"}]}}]
        }});
        await sdk.invoke({requestId,operationId:"picture",toolName:"page_look",input:{page:2}});
        return {content:"排版完成"};
      }}
    });
    const options = {controller,locale:"zh-CN",theme:defaultTheme,onClose() {},ownerDocument:document};
    const mount = mountAiChatWorkspace(options);
    mount.element.style.cssText="position:fixed;inset:0;z-index:1000";
    document.body.append(mount.element);
    controller.setDraft("制作海报");
    await controller.submit();
  },root);
  const action = page.getByRole("button",{name:"确认本次草稿"});
  await expect(action).toBeVisible();
  await expect(page.locator(".qk-ai-chat")).toContainText("排版完成");
  await expect(page.locator(".qk-ai-chat")).not.toContainText("执行失败");
  expect(await page.evaluate(()=>window.whiteboardDemo!.getPage().scene.elements)).toHaveLength(0);
  await action.click();
  expect(await page.evaluate(()=>window.whiteboardDemo!.getPage().scene.elements.length)).toBeGreaterThan(0);
});

test("an approved SDK arrangement edits only the selected notes and preserves the private discussion",async({page})=>{
  await page.goto("/");
  const canvas=page.locator(".qk-board-canvas");
  const base="/@fs"+fileURLToPath(new URL("../../",import.meta.url));
  await canvas.evaluate(async(_,path)=>{
    const {createWhiteboardDocument,editWhiteboardScene}=await import(/* @vite-ignore */ path+"whiteboard/src/index.ts");
    const scene=editWhiteboardScene(createWhiteboardDocument("arrange").scene,{nodes:[
      {id:"a",label:"选题",x:40,y:80,noteStyle:"plain"},
      {id:"b",label:"拍摄",x:350,y:140,noteStyle:"plain"},
      {id:"c",label:"保留原样",x:750,y:30,noteStyle:"plain"}
    ]});
    scene.quirekitWorkshop={"comment:1":{kind:"comment",text:"不发给模型",target:"a",author:"name",reply:"",time:123}};
    const runtime=window.whiteboardDemo!;
    await runtime.importScene(JSON.stringify(scene));
    runtime.restoreViewport!({point:{x:420,y:160},k:1});
  },base);
  const box=(await canvas.boundingBox())!;
  await page.mouse.move(box.x+box.width/2-420,box.y+box.height/2-150);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width/2+250,box.y+box.height/2+250,{steps:6});
  await page.mouse.up();
  const result=await page.evaluate(async path=>{
    const {createWhiteboardAssistant}=await import(/* @vite-ignore */ path+"whiteboard-editor/src/assistant/task.ts");
    const runtime=window.whiteboardDemo!;
    const initial=runtime.getPage();
    let next:unknown;
    const task=await createWhiteboardAssistant(runtime,document,(value:unknown)=>{next=value;});
    const sdk=task.createDocument();
    const {id:requestId}=sdk.captureRequest();
    try{
      const read=await sdk.invoke({requestId,operationId:"read",toolName:"document_read",input:{}});
      const block=/\[(b\d+)\][^\n]*白板/u.exec(read.value.text)?.[1];
      const selected=await sdk.invoke({requestId,operationId:"scope",toolName:"document_read",input:{selection:{}}});
      const write=await sdk.invoke({requestId,operationId:"arrange",toolName:"document_edit",input:{operations:[
        {op:"updateWhiteboard",block,params:{id:initial.id,revision:0,layout:{direction:"right",ids:["a","b"],x:10,y:100}}}
      ]}});
      const isolated=JSON.stringify(runtime.getPage())===JSON.stringify(initial);
      const applied=!!next && task.apply(next);
      const current=runtime.getPage().scene;
      return {scope:selected.summary,summary:write.summary,isolated,applied,leak:JSON.stringify([read,next]).includes("不发给模型"),
        y:current.elements.filter(e=>e.id==="a"||e.id==="b").map(e=>e.y),
        x:current.elements.filter(e=>e.id==="a"||e.id==="b").map(e=>e.x),
        kept:JSON.stringify(current.elements.find(e=>e.id==="c"))===JSON.stringify(initial.scene.elements.find(e=>e.id==="c")),
        comments:JSON.stringify(current).includes("不发给模型")};
    }finally{sdk.releaseRequest(requestId);sdk.destroy();task.destroy();}
  },base);
  expect(result.scope).toContain("选题");
  expect(result.scope).toContain("拍摄");
  expect(result.scope).not.toContain("保留原样");
  expect(result.summary).toContain("Applied 1 operation");
  expect(result).toMatchObject({isolated:true,applied:true,leak:false,y:[100,100],x:[10,326],kept:true,comments:true});
  await page.getByRole("button",{name:"撤销",exact:true}).click();
  expect(await page.evaluate(()=>window.whiteboardDemo!.getPage().scene.elements.find(e=>e.id==="a")?.y)).toBe(80);
});

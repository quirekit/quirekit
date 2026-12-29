import { expect, it } from "vitest";
import { createAiChatController } from "../session/controller";
import { createChatFixture } from "../session/fixture.test-support";
import { expandSlashCommands } from "../composer/slash";
import { prepareChatTask, restoreChatDraft } from "./draft";

it("keeps written text and existing picks when adding a skill, including a second click", async () => {
  const commands = [{id:"slides", label:"封面", prompt:"use cover"}];
  const controller = createAiChatController({...createChatFixture().options, slashCommands:() => commands});
  try {
    controller.setDraft("文档 📄");
    const task = {skill:"slides", prompt:"画一个封面"};
    const first = prepareChatTask(controller, task, []);
    const again = prepareChatTask(controller, task, first);
    expect(controller.getSnapshot().draft).toBe("文档 📄\n\n/封面 画一个封面");
    expect(again).toEqual(first);
    expect(again).toHaveLength(1);
    const next = prepareChatTask(controller, {...task, prompt:"换个标题"}, again);
    expect(next).toHaveLength(2);
    expect(expandSlashCommands(controller.getSnapshot().draft, next, commands))
      .toBe("文档 📄\n\nuse cover 画一个封面\n\nuse cover 换个标题");
    expect(prepareChatTask(controller, {skill:"missing", prompt:"普通任务"}, next)).toEqual(next);
    expect(controller.getSnapshot().draft.endsWith("\n\n普通任务")).toBe(true);
  } finally { await controller.destroy(); }
});

it("restores only the explicit occurrence after a prefix and never duplicates mentions or sends", async () => {
  const controller = createAiChatController(createChatFixture().options);
  try {
    const prompt = "@Intro then @Intro";
    const references = [{ key:"intro", label:"Intro", offset:prompt.lastIndexOf("@Intro") }];
    controller.setDraft("📑 Keep my text");
    const tokens = restoreChatDraft(controller, prompt, [], references);
    const draft = controller.getSnapshot().draft;
    expect(draft).toBe("📑 Keep my text\n\n" + prompt);
    expect(tokens).toHaveLength(1);
    expect(tokens[0]).toMatchObject({key:"doc:intro",from:draft.lastIndexOf("@Intro"),to:draft.length});
    expect(restoreChatDraft(controller, prompt, tokens, references)).toBe(tokens);
    expect(controller.getSnapshot().messages).toHaveLength(0);
  } finally { await controller.destroy(); }
});

/** A task on the start page; picking it puts its skill or words in the composer, without sending. */
export interface AiChatStartTask {
  /** Stable identity. */
  readonly id: string;
  /** Button text. */
  readonly label: string;
  /** Icon from the shared icon set. */
  readonly icon?: string | undefined;
  /** Words placed in the composer, after the skill when there is one. */
  readonly prompt: string;
  /** Slash command placed first in the composer, so the model reads and follows that skill. */
  readonly skill?: string | undefined;
}

/** A template on the start page; picking it puts its words in the composer for the person to complete. */
export interface AiChatStartTemplate {
  /** Stable identity. */
  readonly id: string;
  /** Card name. */
  readonly label: string;
  /** One line under the name. */
  readonly description?: string | undefined;
  /** Group the template is listed under. */
  readonly group?: string | undefined;
  /** Preview picture, such as an SVG data URL. */
  readonly image?: string | undefined;
  /** Width over height of the preview; default 16:9. */
  readonly aspect?: number | undefined;
  /** Words placed in the composer. */
  readonly prompt: string;
}

/** What an empty conversation offers: a greeting, the product's tasks and its templates. */
export interface AiChatStartPage {
  /** Greeting above the composer; default “今天想写什么？”. */
  readonly title?: string | undefined;
  /** Common tasks of the product. */
  readonly tasks?: readonly AiChatStartTask[] | undefined;
  /** Heading of the template library. */
  readonly templatesTitle?: string | undefined;
  /** Templates, listed by group. */
  readonly templates?: readonly AiChatStartTemplate[] | undefined;
}

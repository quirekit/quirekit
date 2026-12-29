/** Host command on the topic context menu, such as copying a link to the topic. */
export interface MindEditorTopicAction {
  /** Stable identity within this editor. */ readonly id: string;
  /** Visible and accessible name. */ readonly label: string;
  /** Icon name resolved by the current QuireIconProvider. */ readonly icon?: string;
  /** @param topicId - Identity of the single selected topic. */ readonly run: (topicId: string) => void;
}

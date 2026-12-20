import { positionChatCandidates } from "../../../components/chat/rich-input/position";
import { watchEffect, type Ref } from 'vue';

/** Position an input-owned candidate surface without moving editor focus or theme scope.
 * @param anchor - Native multiline input.
 * @param popup - Candidate surface rendered alongside the input.
 * @param open - Whether candidates are visible.
 */
export function useChatCandidatePosition(anchor: Ref<HTMLTextAreaElement | null>, popup: Ref<HTMLElement | null>, open: Ref<boolean>): void {
  watchEffect(onCleanup => {
    const input = anchor.value;
    const element = popup.value;
    if (!open.value || !input || !element) return;
    // Anchor to Composer's full surface so a bottom-docked input opens over the conversation.
    onCleanup(positionChatCandidates(input, element));
  }, { flush: 'post' });
}

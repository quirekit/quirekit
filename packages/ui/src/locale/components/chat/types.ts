/** Display states shared by messages, parts, tools and processes. */
export interface StatusMessages {
  /** Message waiting for a reply. */
  readonly pending: string;
  /** Message or reasoning still being received. */
  readonly streaming: string;
  /** Part finished. */
  readonly complete: string;
  /** Generation stopped with partial content kept. */
  readonly stopped: string;
  /** Generation failed. */
  readonly error: string;
  /** Tool queued. */
  readonly queued: string;
  /** Tool running. */
  readonly running: string;
  /** Tool waiting for outside input. */
  readonly waiting: string;
  /** Tool succeeded. */
  readonly succeeded: string;
  /** Tool failed. */
  readonly failed: string;
  /** Tool cancelled. */
  readonly cancelled: string;
  /** The turn ended before a terminal tool result was observed. */
  readonly interrupted: string;
}

/** Composer, ComposerInput, ComposerSubmit and RichInput text. */
export interface ComposerMessages {
  /** Default accessible name of the input. */
  readonly label: string;
  /** Default empty-draft hint. */
  readonly placeholder: string;
  /** Send action. */
  readonly submit: string;
  /** Stop action. */
  readonly stop: string;
  /** Accessible name of the mention and command suggestion list. */
  readonly candidates: string;
}

/** Message, MessageActions and MessageBranch text. */
export interface MessageMessages {
  /** Copy action of a reply. */
  readonly copy: string;
  /** Copy succeeded. */
  readonly copied: string;
  /** Copy failed. */
  readonly copyError: string;
  /** Overflow action menu. */
  readonly more: string;
  /** Previous branch action. */
  readonly previousBranch: string;
  /** Next branch action. */
  readonly nextBranch: string;
  /** Selected branch is missing. */
  readonly branchUnavailable: string;
  /** Position of the selected branch, 1-based. */
  readonly branchPosition: (current: number, total: number) => string;
}

/** MessagePart fallbacks. */
export interface PartMessages {
  /** Optional renderer diagnostics for custom consumer presentations. */
  readonly markdownFallback: string;
  /** Part kind that has no presentation. */
  readonly unsupported: string;
}

/** Reasoning text. */
export interface ReasoningMessages {
  /** Default disclosure title. */
  readonly title: string;
}

/** Tool text. */
export interface ToolMessages {
  /** Accessible name of the tool input. */
  readonly input: string;
  /** Accessible name of the tool output. */
  readonly output: string;
  /** No input or output to show yet. */
  readonly empty: string;
}

/** MessageList text. */
export interface ListMessages {
  /** Default accessible name of the scroll area. */
  readonly label: string;
  /** Load older messages. */
  readonly loadOlder: string;
  /** Jump back to the latest message. */
  readonly latest: string;
  /** No messages yet. */
  readonly empty: string;
}

/** Confirmation text. */
export interface ConfirmationMessages {
  /** Approve action. */
  readonly approve: string;
  /** Reject action. */
  readonly reject: string;
  /** Waiting for a decision. */
  readonly pending: string;
  /** Decision being submitted. */
  readonly submitting: string;
  /** Request approved. */
  readonly approved: string;
  /** Request rejected. */
  readonly rejected: string;
  /** Request expired. */
  readonly expired: string;
  /** Submission failed without a host-supplied reason. */
  readonly failed: string;
}

/** Question text. */
export interface QuestionMessages {
  /** Open the host-owned answer surface. */
  readonly open: string;
  /** Submit action. */
  readonly submit: string;
  /** Answers being submitted. */
  readonly submitting: string;
  /** Request answered. */
  readonly answered: string;
  /** Request expired. */
  readonly expired: string;
  /** Required question left empty. */
  readonly required: string;
  /** Optional question left empty, in the answer summary. */
  readonly unanswered: string;
  /** Selected custom option without text. */
  readonly customRequired: string;
  /** Default hint of the custom answer field. */
  readonly customPlaceholder: string;
  /** Reveal completed answers. */
  readonly showAnswers: string;
  /** Collapse completed answers. */
  readonly hideAnswers: string;
  /** Submission failed without a host-supplied reason. */
  readonly failed: string;
  /** Position of a question within the request, 1-based. */
  readonly position: (current: number, total: number) => string;
}

/** Chat interface text, grouped by sub-component. */
export interface Messages {
  /** Shared display states. */
  readonly status: StatusMessages;
  /** Input and send controls. */
  readonly composer: ComposerMessages;
  /** Message footer, copy and branch navigation. */
  readonly message: MessageMessages;
  /** Part fallbacks. */
  readonly part: PartMessages;
  /** Reasoning disclosure. */
  readonly reasoning: ReasoningMessages;
  /** Tool disclosure. */
  readonly tool: ToolMessages;
  /** Message list. */
  readonly list: ListMessages;
  /** Approval request. */
  readonly confirmation: {
    /** Authorizing a tool or action to run. */
    readonly permission: ConfirmationMessages;
    /** Reviewing proposed content changes. */
    readonly review: ConfirmationMessages;
  };
  /** Question request. */
  readonly question: QuestionMessages;
}

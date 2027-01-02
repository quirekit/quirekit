import { TagsInput } from "@ark-ui/react/tags-input";
import { defaultControlSize, focusFieldSurface, guardTagsPasteLimit, type QuireKitTagsInputInvalidDetails } from "@quirekit/ui/shared";
import { useId, useState } from "react";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControl } from "../shared/control";
import type { QuireTagsInputProps } from "./types";

/** @param props - Tag model, clipboard and validation policies. @returns A labelled collection and draft input. */
export function QuireTagsInput(props: QuireTagsInputProps) {
  const { field } = useControl();
  const { label, size = defaultControlSize, width = "100%", value, defaultValue = [], description, errorText, placeholder, className,
    max = Infinity, delimiter = ",", addOnPaste = true, allowDuplicates = false, allowOverflow = false, editable = true,
    blurBehavior = "clear", clearable = true, sanitizeValue = (v: string) => v.trim(), renderItem, renderItemStart, renderMeta, renderMessage,
    disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false, required = field?.required ?? false,
    invalid = field?.invalid ?? false, onValueChange, onInputValueChange, onValueInvalid, ...rest } = props;
  const text = useQuireKitMessages("tagsInput");
  const [failure, setFailure] = useState<QuireKitTagsInputInvalidDetails["reason"]>();
  const policy = { max, delimiter, addOnPaste, allowDuplicates, allowOverflow, sanitizeValue };
  const messageId = useId();
  const rejected = invalid || failure !== undefined;
  const message = invalid ? errorText ?? text.invalid : failure === "rangeOverflow" ? text.overflow(max)
    : failure ? text.rejected : description;

  /** @param details - Shared Ark and clipboard validation failure. */
  function reject(details: QuireKitTagsInputInvalidDetails) {
    setFailure(details.reason);
    onValueInvalid?.(details);
  }
  return <TagsInput.Root {...rest} {...policy} value={value && [...value]} defaultValue={[...defaultValue]}
    editable={editable} blurBehavior={blurBehavior} disabled={disabled} readOnly={readOnly} required={required}
    invalid={rejected} style={{ width }} className={cx("qk-tags-input", rejected && "qk-tags-input--invalid",
      disabled && "qk-tags-input--disabled", readOnly && "qk-tags-input--readonly", className)}
    translations={{
      clearTriggerLabel: text.clearAll, deleteTagTriggerLabel: text.remove, tagSelected: text.selected,
      tagAdded: text.added, tagsPasted: values => text.pasted(values.length), tagEdited: text.editing,
      tagUpdated: text.updated, tagDeleted: text.removed, noTagsSelected: text.noneSelected, inputLabel: count => text.inputLabel(label, count)
    }}
    onValueChange={details => { setFailure(undefined); onValueChange?.(details.value); }}
    onInputValueChange={details => onInputValueChange?.(details.inputValue)} onValueInvalid={reject}>
    <TagsInput.Context>{api => <>
      <span className="qk-tags-input__header">
        <TagsInput.Label className="qk-tags-input__label">{label}
          {required && <span className="qk-tags-input__required" aria-hidden="true">*</span>}
        </TagsInput.Label>
        <span className="qk-tags-input__meta">
          {renderMeta ? renderMeta({ count: api.count, atMax: api.atMax }) : <>{api.count}{Number.isFinite(max) && " / " + max}</>}
        </span>
      </span>
      <TagsInput.Control className={"qk-tags-input__control qk-tags-input__control--" + size}
        data-clearable={clearable && !readOnly ? "" : undefined} onMouseDown={event => focusFieldSurface(event, ".qk-tags-input__input:not(:disabled)")}>
        {api.value.map((tag, index) => <TagsInput.Item key={tag + "-" + index} index={index} value={tag} className="qk-tags-input__item">
          <TagsInput.ItemContext>{state => <>
            <TagsInput.ItemPreview className="qk-tags-input__item-preview">
              {renderItem ? renderItem({
                value: tag, index, editing: state.editing, highlighted: state.highlighted,
                remove: () => { if (!disabled && !readOnly) api.setValue(api.value.filter((_, i) => i !== index)); }
              }) : <>
                {renderItemStart && <span className="qk-tags-input__item-start" onPointerDown={event => event.stopPropagation()}
                  onMouseDown={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>{renderItemStart({ value: tag, index })}</span>}
                <TagsInput.ItemText className="qk-tags-input__item-text">{tag}</TagsInput.ItemText>
                {!readOnly && <TagsInput.ItemDeleteTrigger className="qk-field-action qk-tags-input__delete"
                  // The tag's pointer guard must not cancel a touch click on its own remove button.
                  onPointerDown={event => { if (event.pointerType === "touch") event.stopPropagation(); }}
                  onMouseDown={event => { if (event.button === 0) event.preventDefault(); }}>
                  <QuireIcon name="close" size={12} />
                </TagsInput.ItemDeleteTrigger>}
              </>}
            </TagsInput.ItemPreview>
            <TagsInput.ItemInput className="qk-tags-input__item-input" />
          </>}</TagsInput.ItemContext>
        </TagsInput.Item>)}
        <TagsInput.Input className="qk-tags-input__input" placeholder={api.atMax ? text.atMax : placeholder ?? text.placeholder}
          aria-describedby={message === undefined ? undefined : messageId} onInputCapture={event => {
            if (disabled || readOnly) return;
            // Restoring a rejected draft also fires Ark's change callback. Only
            // a new user edit should clear its error.
            if (event.currentTarget.value) setFailure(undefined);
            guardTagsPasteLimit(event.nativeEvent, api, policy, reject);
            if (event.nativeEvent.cancelBubble) event.stopPropagation();
          }} />
        {clearable && api.count > 0 && !readOnly && <TagsInput.ClearTrigger className="qk-field-action qk-tags-input__clear">
          <QuireIcon name="close" size={12} />
        </TagsInput.ClearTrigger>}
      </TagsInput.Control>
      <TagsInput.HiddenInput />
      {message !== undefined && <p id={messageId} role={rejected ? "alert" : undefined}
        className={cx("qk-tags-input__message", rejected && "qk-tags-input__message--error")}>
        {renderMessage ? renderMessage({ invalid: rejected }) : message}
      </p>}
    </>}</TagsInput.Context>
  </TagsInput.Root>;
}

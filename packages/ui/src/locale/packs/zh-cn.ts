import * as htmlSandbox from "../components/html-sandbox";
import * as mediaPlayer from "../components/media-player";
import type { QuireKitLocale } from "../types";
import * as calendar from "../components/calendar";
import * as dateInput from "../components/date-input";
import * as datePicker from "../components/date-picker";
import * as dateRangePicker from "../components/date-range-picker";
import * as dateTimePicker from "../components/date-time-picker";
import * as dateTimeRangePicker from "../components/date-time-range-picker";
import * as timeInput from "../components/time-input";
import * as timePicker from "../components/time-picker";
import * as timeRangePicker from "../components/time-range-picker";
import * as picker from "../components/picker";
import * as chat from "../components/chat";
import * as sources from "../components/sources";
import * as attachment from "../components/attachment";
import * as terminalOutput from "../components/terminal-output";
import * as colorPicker from "../components/color-picker";
import * as image from "../components/image";
import * as imageCropper from "../components/image-cropper";
import * as imagePreview from "../components/image-preview";
import * as qrCode from "../components/qr-code";
import * as avatar from "../components/avatar";
import * as comment from "../components/comment";
import * as carousel from "../components/carousel";
import * as emojiPicker from "../components/emoji-picker";
import * as codeBlock from "../components/code-block";
import * as diffViewer from "../components/diff-viewer";
import * as table from "../components/table";
import * as pagination from "../components/pagination";
import * as transfer from "../components/transfer";
import * as treeSelect from "../components/tree-select";
import * as cascader from "../components/cascader";
import * as hierarchyPicker from "../components/hierarchy-picker";
import * as listbox from "../components/listbox";
import * as select from "../components/select";
import * as combobox from "../components/combobox";
import * as input from "../components/input";
import * as inputNumber from "../components/input-number";
import * as tagsInput from "../components/tags-input";
import * as pinInput from "../components/pin-input";
import * as rating from "../components/rating";
import * as editable from "../components/editable";
import * as field from "../components/field";
import * as fieldset from "../components/fieldset";
import * as form from "../components/form";
import * as formField from "../components/form-field";
import * as inspector from "../components/inspector";
import * as clipboard from "../components/clipboard";
import * as actionMenu from "../components/action-menu";
import * as actionSheet from "../components/action-sheet";
import * as alert from "../components/alert";
import * as anchor from "../components/anchor";
import * as badge from "../components/badge";
import * as breadcrumb from "../components/breadcrumb";
import * as dialog from "../components/dialog";
import * as drawer from "../components/drawer";
import * as popconfirm from "../components/popconfirm";
import * as tour from "../components/tour";
import * as popover from "../components/popover";
import * as toast from "../components/toast";
import * as navigationMenu from "../components/navigation-menu";
import * as commandPalette from "../components/command-palette";
import * as steps from "../components/steps";
import * as timeline from "../components/timeline";
import * as tag from "../components/tag";
import * as toolbar from "../components/toolbar";
import * as editBar from "../components/edit-bar";
import * as splitter from "../components/splitter";
import * as statistic from "../components/statistic";
import * as progress from "../components/progress";
import * as presetGallery from "../components/preset-gallery";
import * as presetPicker from "../components/preset-picker";
import * as choicePicker from "../components/choice-picker";
import * as prose from "../components/prose";
import * as selectionHandles from "../components/selection-handles";
import * as iconCatalog from "../components/icon-catalog";
import * as fileUpload from "../components/file-upload";
import * as jsonViewer from "../components/json-viewer";
import * as tabs from "../components/tabs";

/** Built-in Simplified Chinese, the default when no language is chosen. */
export const quireKitZhCN: QuireKitLocale = {
  code: "zh-CN",
  messages: {
    mediaPlayer: mediaPlayer.zhCN,
    calendar: calendar.zhCN,
    dateInput: dateInput.zhCN,
    datePicker: datePicker.zhCN,
    dateRangePicker: dateRangePicker.zhCN,
    dateTimePicker: dateTimePicker.zhCN,
    dateTimeRangePicker: dateTimeRangePicker.zhCN,
    timeInput: timeInput.zhCN,
    timePicker: timePicker.zhCN,
    timeRangePicker: timeRangePicker.zhCN,
    picker: picker.zhCN,
    chat: chat.zhCN,
    sources: sources.zhCN,
    attachment: attachment.zhCN,
    terminalOutput: terminalOutput.zhCN,
    colorPicker: colorPicker.zhCN,
    image: image.zhCN,
    imageCropper: imageCropper.zhCN,
    imagePreview: imagePreview.zhCN,
    qrCode: qrCode.zhCN,
    avatar: avatar.zhCN,
    comment: comment.zhCN,
    carousel: carousel.zhCN,
    emojiPicker: emojiPicker.zhCN,
    codeBlock: codeBlock.zhCN,
    diffViewer: diffViewer.zhCN,
    table: table.zhCN,
    pagination: pagination.zhCN,
    transfer: transfer.zhCN,
    treeSelect: treeSelect.zhCN,
    cascader: cascader.zhCN,
    hierarchyPicker: hierarchyPicker.zhCN,
    listbox: listbox.zhCN,
    select: select.zhCN,
    combobox: combobox.zhCN,
    input: input.zhCN,
    inputNumber: inputNumber.zhCN,
    tagsInput: tagsInput.zhCN,
    pinInput: pinInput.zhCN,
    rating: rating.zhCN,
    editable: editable.zhCN,
    field: field.zhCN,
    fieldset: fieldset.zhCN,
    form: form.zhCN,
    formField: formField.zhCN,
    inspector: inspector.zhCN,
    clipboard: clipboard.zhCN,
    actionMenu: actionMenu.zhCN,
    actionSheet: actionSheet.zhCN,
    alert: alert.zhCN,
    anchor: anchor.zhCN,
    badge: badge.zhCN,
    breadcrumb: breadcrumb.zhCN,
    dialog: dialog.zhCN,
    drawer: drawer.zhCN,
    popconfirm: popconfirm.zhCN,
    tour: tour.zhCN,
    popover: popover.zhCN,
    toast: toast.zhCN,
    navigationMenu: navigationMenu.zhCN,
    commandPalette: commandPalette.zhCN,
    steps: steps.zhCN,
    timeline: timeline.zhCN,
    tag: tag.zhCN,
    toolbar: toolbar.zhCN,
    editBar: editBar.zhCN,
    splitter: splitter.zhCN,
    statistic: statistic.zhCN,
    progress: progress.zhCN,
    presetGallery: presetGallery.zhCN,
    presetPicker: presetPicker.zhCN,
    choicePicker: choicePicker.zhCN,
    prose: prose.zhCN,
    selectionHandles: selectionHandles.zhCN,
    iconCatalog: iconCatalog.zhCN,
    fileUpload: fileUpload.zhCN,
    htmlSandbox: htmlSandbox.zhCN,
    jsonViewer: jsonViewer.zhCN,
    tabs: tabs.zhCN
  }
};

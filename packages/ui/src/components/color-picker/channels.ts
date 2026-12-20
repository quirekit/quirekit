import type { Color } from "@zag-js/color-utils";
import type { NumericFormat, NumericChannel, ChannelDefinition, ProjectedChannel } from "./types";

const channelDefinitions: Record<NumericFormat, readonly ChannelDefinition[]> = {
  rgb: [
    { channel: "red", label: "R", min: 0, max: 255 },
    { channel: "green", label: "G", min: 0, max: 255 },
    { channel: "blue", label: "B", min: 0, max: 255 }
  ],
  hsl: [
    { channel: "hue", label: "H", min: 0, max: 360 },
    { channel: "saturation", label: "S", min: 0, max: 100 },
    { channel: "lightness", label: "L", min: 0, max: 100 }
  ],
  hsb: [
    { channel: "hue", label: "H", min: 0, max: 360 },
    { channel: "saturation", label: "S", min: 0, max: 100 },
    { channel: "brightness", label: "B", min: 0, max: 100 }
  ]
};
const machineFormats = { rgb: "rgba", hsl: "hsla", hsb: "hsba" } as const;

/**
 * @param format - Selected input channels.
 * @param source - Full precision color.
 * @returns Rounded values for numeric inputs.
 */
export function projectColorChannels(format: NumericFormat, source: Color): readonly ProjectedChannel[] {
  const color = source.toFormat(machineFormats[format]);
  return channelDefinitions[format].map(definition => ({
    ...definition, value: Math.round(color.getChannelValue(definition.channel))
  }));
}

/**
 * @param format - Color space being edited.
 * @param source - Color before the edit.
 * @param channel - Edited component.
 * @param value - Intermediate input.
 * @returns A bounded color expression or undefined for incomplete input.
 */
export function editColorChannel(format: NumericFormat, source: Color, channel: NumericChannel, value: string) {
  const parsedValue = Number.parseFloat(value);
  if (!Number.isFinite(parsedValue)) return;

  const values = Object.fromEntries(projectColorChannels(format, source).map(item => [item.channel, item.value]));
  const definition = channelDefinitions[format].find(item => item.channel === channel);
  if (definition === undefined) return;
  values[channel] = Math.min(definition.max, Math.max(definition.min, parsedValue));
  const alpha = source.getChannelValue("alpha");

  if (format === "rgb") {
    return `rgba(${values.red}, ${values.green}, ${values.blue}, ${alpha})`;
  } else if (format === "hsl") {
    return `hsla(${values.hue}, ${values.saturation}%, ${values.lightness}%, ${alpha})`;
  } else {
    return `hsba(${values.hue}, ${values.saturation}%, ${values.brightness}%, ${alpha})`;
  }
}

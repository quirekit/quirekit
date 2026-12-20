import type {
  QuireKitDescriptionItem, QuireKitDescriptionsProps, QuireKitStatisticProps, QuireKitStatisticValueSlotProps,
  QuireKitTimelineItemContext, QuireKitTimelineProps
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ReactNode } from "react";

/** Original description pair and input position. */
export interface QuireDescriptionContext {
  /** Source pair. */
  item: QuireKitDescriptionItem;
  /** Zero-based source index. */
  index: number;
}

/** Native description list with responsive columns. */
export interface QuireDescriptionsProps extends Omit<QuireKitDescriptionsProps, "title">,
  Omit<ComponentPropsWithRef<"div">, "title" | "children"> {
  /** Visible heading used as the list name. */
  title?: ReactNode;
  /** Actions beside the heading. */
  trailing?: ReactNode;
  /** Term content for each item. */
  renderLabel?: (context: QuireDescriptionContext) => ReactNode;
  /** Custom presentation for each definition. */
  renderValue?: (context: QuireDescriptionContext) => ReactNode;
}

/** A numerical measurement with locale-aware formatting. */
export interface QuireStatisticProps extends Omit<QuireKitStatisticProps, "title" | "prefix" | "suffix" | "description">,
  Omit<ComponentPropsWithRef<"dl">, "title" | "prefix" | "children"> {
  /** Measurement name. */
  title: ReactNode;
  /** Prefix shown only for an available measurement. */
  prefix?: ReactNode;
  /** Suffix shown only for an available measurement. */
  suffix?: ReactNode;
  /** Supporting context. */
  description?: ReactNode;
  /** Optional value presentation with the formatted and raw measurement. */
  renderValue?: (context: QuireKitStatisticValueSlotProps) => ReactNode;
}

/** Chronological events with custom regions keyed to the source order. */
export interface QuireTimelineProps extends QuireKitTimelineProps, Omit<ComponentPropsWithRef<"div">, "children"> {
  /** Decorative event marker. */
  renderIndicator?: (context: QuireKitTimelineItemContext) => ReactNode;
  /** Display time, preserving the native time element if applicable. */
  renderTime?: (context: QuireKitTimelineItemContext) => ReactNode;
  /** Event heading. */
  renderTitle?: (context: QuireKitTimelineItemContext) => ReactNode;
  /** Explanatory text for the event. */
  renderDescription?: (context: QuireKitTimelineItemContext) => ReactNode;
  /** Additional event content or actions. */
  renderContent?: (context: QuireKitTimelineItemContext) => ReactNode;
  /** Placeholder used instead of the localized default. */
  empty?: ReactNode;
}

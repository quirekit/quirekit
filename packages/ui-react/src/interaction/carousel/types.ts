import type { QuireKitCarouselItem, QuireKitCarouselProps, QuireKitCarouselItemSlotProps, QuireKitCarouselPageSlotProps } from "@quirekit/ui/shared";
import type { HTMLAttributes, ReactNode } from "react";

/** Paged slides or a centered stack of interactive cards. */
export interface QuireCarouselProps<Item extends QuireKitCarouselItem = QuireKitCarouselItem>
  extends QuireKitCarouselProps<Item>, Omit<HTMLAttributes<HTMLElement>, "children" | keyof QuireKitCarouselProps> {
  /** Controlled zero-based page index. */
  page?: number;
  /** Requested page after manual or automatic navigation. */
  onPageChange?: (page: number) => void;
  /** Original item, position and current visibility. */
  renderItem?: (context: QuireKitCarouselItemSlotProps<Item>) => ReactNode;
  /** Custom progress text. */
  renderPage?: (context: QuireKitCarouselPageSlotProps) => ReactNode;
  /** Content for an empty collection. */
  empty?: ReactNode;
}

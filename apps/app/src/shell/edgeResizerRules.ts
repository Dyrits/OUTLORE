const overhang = 4;

/** Where a pane's resize strip sits and how wide it is. */
export const edgeResizerStripOf = ({
  gap = 0,
  side,
  width,
}: {
  /** The gap between this pane and the panel beside it; 0 when they meet with no gap. */
  readonly gap?: number | undefined;
  readonly side: "end" | "start";
  readonly width: number;
}): { readonly left: number; readonly width: number } => ({
  // Span the full gap and overhang both borders so the resize cursor sits on each panel edge and across the seam
  // rather than shifting inward; on a start edge, the gap lies to the left of the pane at negative coordinates.
  left: side === "end" ? width - overhang : -gap - overhang,
  width: gap + overhang * 2,
});

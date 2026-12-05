import { useCallback, useRef, useState } from "react";
import { type ColumnKind, minColumnWidth, type PlannedColumn } from "./columnPlan";
import {
  type ColumnShares,
  columnSharesOf,
  readColumnShares,
  rememberColumnShares,
  resizedShares,
} from "./columnShares";

/** What the columns' edges ask of the widths the owner dragged them to. */
export type ColumnSharesControl = {
  /** Moves room between two neighbours by `dx`, from the widths the drag started with. */
  readonly dragEdge: (left: ColumnKind, right: ColumnKind, dx: number) => void;
  /** Ends a drag: the widths it reached are kept for the device. */
  readonly endDrag: () => void;
  /** Forgets every dragged width, here and on the device. */
  readonly equalizeWidths: () => void;
  readonly shares: ColumnShares;
  /** Starts a drag from the widths the shown columns then have. */
  readonly startDrag: (columnsAtStart: ReadonlyArray<PlannedColumn>) => void;
};

/**
 * The widths the owner dragged the edges to, one list for the device (task 08): a drag sets them, Equal widths forgets
 * them. A drag starts from the widths the columns then have and moves room between two neighbours; the widths it ends
 * with are kept for the device, and only the columns it showed. Folds keep them.
 */
export function useColumnShares(): ColumnSharesControl {
  const [shares, setShares] = useState<ColumnShares>(() => readColumnShares());
  const dragStart = useRef<ColumnShares>({});
  const lastDrag = useRef<ColumnShares>({});
  const startDrag = useCallback((columnsAtStart: ReadonlyArray<PlannedColumn>) => {
    const widths = columnSharesOf(columnsAtStart);
    dragStart.current = widths;
    lastDrag.current = widths;
  }, []);
  const dragEdge = useCallback((left: ColumnKind, right: ColumnKind, dx: number) => {
    const next = resizedShares({ dx, leastWidth: minColumnWidth, left, right, widths: dragStart.current });
    lastDrag.current = next;
    setShares(next);
  }, []);
  const endDrag = useCallback(() => rememberColumnShares(lastDrag.current), []);
  const equalizeWidths = useCallback(() => {
    setShares({});
    rememberColumnShares({});
  }, []);
  return { dragEdge, endDrag, equalizeWidths, shares, startDrag };
}

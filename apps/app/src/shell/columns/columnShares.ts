// The widths the owner dragged the columns to, one list for the device (realm-workspaces, task 08): the rules of the
// shares, and the browser's storage of them. The plan scales the shares to the room it has; nothing here knows of a window.

import { deviceStorage, readDeviceItem } from "../../foundation/deviceStorage";
import type { ColumnKind, PlannedColumn } from "./columnPlan";

/** The width each column kind was last dragged to, in points; a drag keeps only the columns it showed. */
export type ColumnShares = Readonly<Partial<Record<ColumnKind, number>>>;

/** The columns the device can hold a width of. */
const columnKinds = ["channel", "quest", "errand"] as const satisfies ReadonlyArray<ColumnKind>;

/**
 * The weight of each shown column: the width it was last dragged to, or the mean of the stored ones when it has none,
 * so that all of them share by proportion. With nothing stored every weight is one, which shares the room equally.
 */
export function shownWeightsOf(shares: ColumnShares, shown: ReadonlyArray<ColumnKind>): Array<number> {
  const stored = columnKinds
    .map((kind) => shares[kind])
    .filter((width): width is number => width !== undefined && width > 0);
  const fallback = stored.length === 0 ? 1 : stored.reduce((sum, width) => sum + width, 0) / stored.length;
  return shown.map((kind) => {
    const width = shares[kind];
    return width !== undefined && width > 0 ? width : fallback;
  });
}

/**
 * Shares `room` between the weights, each column at least `leastWidth`, the weights keeping their proportion
 * otherwise: the ones the room cannot hold stand at the least width, until it can hold none of them.
 */
export function sharesOf(room: number, weights: ReadonlyArray<number>, leastWidth: number): Array<number> {
  const widths = weights.map(() => 0);
  const fixed = new Set<number>();
  for (let round = 0; round <= weights.length; round += 1) {
    const free = weights.map((_, index) => index).filter((index) => !fixed.has(index));
    const total = free.reduce((sum, index) => sum + (weights[index] ?? 1), 0);
    const left = room - fixed.size * leastWidth;
    const tooSmall = free.filter((index) => (left * (weights[index] ?? 1)) / total < leastWidth);
    if (tooSmall.length === 0 || tooSmall.length === free.length) {
      for (const index of free)
        widths[index] = tooSmall.length === 0 ? (left * (weights[index] ?? 1)) / total : leastWidth;
      break;
    }
    for (const index of tooSmall) {
      fixed.add(index);
      widths[index] = leastWidth;
    }
  }
  return widths;
}

/**
 * The shares after the edge between two neighbouring shown columns is dragged `dx` points to the right: room moves
 * from one to the other, neither below `leastWidth`, and every other share stays as it was.
 */
export function resizedShares(input: {
  dx: number;
  leastWidth: number;
  left: ColumnKind;
  right: ColumnKind;
  widths: ColumnShares;
}): ColumnShares {
  const { dx, leastWidth, left, right, widths } = input;
  const leftWidth = widths[left];
  const rightWidth = widths[right];
  if (leftWidth === undefined || rightWidth === undefined) return widths;
  const sum = leftWidth + rightWidth;
  const nextLeft = Math.min(sum - leastWidth, Math.max(leastWidth, leftWidth + dx));
  const next: Partial<Record<ColumnKind, number>> = { ...widths, [left]: nextLeft, [right]: sum - nextLeft };
  return next;
}

/** The shares the plan's shown columns hold: each one's width, which a drag starts from and the device then remembers. */
export function columnSharesOf(columns: ReadonlyArray<PlannedColumn>): ColumnShares {
  const shares: Partial<Record<ColumnKind, number>> = {};
  for (const column of columns) shares[column.kind] = column.width;
  return shares;
}

/** The key under which the browser remembers the columns' dragged widths. */
const sharesKey = "outlore:column-shares-1";

/** Says whether a value read from storage is a record the shares can be read from. */
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Reads the remembered shares; a platform without storage, or one that refuses it, starts with none. */
export function readColumnShares(): ColumnShares {
  let text: string | null = null;
  try {
    text = readDeviceItem(sharesKey);
  } catch {
    // A refused read starts the columns with the default widths; nothing is written back from it.
    return {};
  }
  const shares: Partial<Record<ColumnKind, number>> = {};
  if (text === null) return shares;
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    return shares;
  }
  if (!isRecord(parsed)) return shares;
  for (const kind of columnKinds) {
    const width = parsed[kind];
    if (typeof width === "number" && Number.isFinite(width) && width > 0) shares[kind] = width;
  }
  return shares;
}

/** Remembers the shares where the platform allows; a refusal only loses the widths. */
export function rememberColumnShares(shares: ColumnShares): void {
  deviceStorage.setItem(sharesKey, JSON.stringify(shares));
}

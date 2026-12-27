import type { MissionState, ThreadState } from "@outlore/contracts";

/** How a state's mark is drawn in a 12 by 12 box: an SVG path, stroked at a width, or filled when it has none. */
export type StateMarkShape = { readonly path: string; readonly strokeWidth: number | null };

const diamond: StateMarkShape = { path: "M6 0.8 11.2 6 6 11.2 0.8 6z", strokeWidth: null };
const disc: StateMarkShape = { path: "M6 2a4 4 0 1 1 0 8a4 4 0 1 1 0-8z", strokeWidth: null };
const ring: StateMarkShape = { path: "M6 2.4a3.6 3.6 0 1 1 0 7.2a3.6 3.6 0 1 1 0-7.2z", strokeWidth: 1.8 };
const arc: StateMarkShape = { path: "M6 1.6a4.4 4.4 0 1 1-4.4 4.4", strokeWidth: 2.2 };
const arcAroundDot: StateMarkShape = {
  path: `${arc.path}M6 5.6a0.4 0.4 0 1 1 0 0.8a0.4 0.4 0 1 1 0-0.8z`,
  strokeWidth: 2.2,
};
const tick: StateMarkShape = { path: "M1.8 6.4 4.6 9 10.2 3", strokeWidth: 2 };
const cross: StateMarkShape = { path: "M2.5 2.5l7 7M9.5 2.5l-7 7", strokeWidth: 2 };
const square: StateMarkShape = { path: "M2.6 2.6h6.8v6.8H2.6z", strokeWidth: null };

/**
 * The shape that marks each state, so a state reads without its color: a diamond wants the owner, an open arc works, an
 * arc around a dot waits on work beneath, a disc rests on the owner's turn, a ring has nothing going on (Fresh and
 * Archived), a tick is fulfilled, a cross failed and a square stopped (CHG-1064).
 */
export const stateMarkShapes = {
  Archived: ring,
  Attention: diamond,
  Failed: cross,
  Fresh: ring,
  Fulfilled: tick,
  Resting: disc,
  Stopped: square,
  Underway: arc,
  Waiting: arcAroundDot,
} as const satisfies Record<ThreadState | MissionState, StateMarkShape>;

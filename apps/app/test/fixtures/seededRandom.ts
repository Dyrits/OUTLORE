/** A repeatable stand-in for `Math.random`, so a failing generated case can be run again from its seed. */
export const createSeededRandom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

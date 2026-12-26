import { Platform } from "react-native";

/** How far each key a radio group owns moves from the focused radio: Space stays, to check it. */
const radioSteps: ReadonlyMap<string, number> = new Map([
  [" ", 0],
  ["ArrowDown", 1],
  ["ArrowLeft", -1],
  ["ArrowRight", 1],
  ["ArrowUp", -1],
]);

/** The radio a key moves to from the one at `current`, or null for a key the group does not own. */
export const radioKeyTargetOf = (key: string, current: number, count: number): number | null => {
  const step = radioSteps.get(key);
  return step === undefined || current < 0 ? null : (current + step + count) % count;
};

/** The one tab stop of a radio group: the checked radio, or the first while none is checked. */
export const radioTabIndexOf = (index: number, checkedIndex: number): 0 | -1 =>
  index === Math.max(checkedIndex, 0) ? 0 : -1;

/** What the key handler reads of a key pressed inside a radio group's element. */
type RadioKeyEvent = {
  readonly currentTarget: {
    readonly querySelectorAll: (selector: string) => ArrayLike<{ readonly focus: () => void }>;
  };
  readonly key: string;
  readonly preventDefault: () => void;
  readonly target: unknown;
};

/** Handles a key pressed in a radio group: arrows focus and check the neighbouring radio, and Space checks the focused one. */
export const radioKeyDownOf =
  <T>(options: ReadonlyArray<T>, onChange: (option: T) => void) =>
  (event: RadioKeyEvent) => {
    const radios = Array.from(event.currentTarget.querySelectorAll('[role="radio"]'));
    const current = radios.findIndex((radio) => radio === event.target);
    const target = radioKeyTargetOf(event.key, current, radios.length);
    if (target === null) return;
    // Space and the arrows would otherwise scroll the page.
    event.preventDefault();
    radios[target]?.focus();
    const option = options[target];
    if (option !== undefined) onChange(option);
  };

/** The props that give a radio group's web element its keys; none elsewhere, or while the group is disabled. */
export const radioGroupKeysOf = <T>(
  options: ReadonlyArray<T>,
  onChange: (option: T) => void,
  isDisabled = false,
): object => (Platform.OS === "web" && !isDisabled ? { onKeyDown: radioKeyDownOf(options, onChange) } : {});

/** The props that put a radio in its web group's single tab stop; none elsewhere, where a negative index would take the focus away. */
export const radioTabStopOf = (index: number, checkedIndex: number): { readonly tabIndex?: 0 | -1 } =>
  Platform.OS === "web" ? { tabIndex: radioTabIndexOf(index, checkedIndex) } : {};

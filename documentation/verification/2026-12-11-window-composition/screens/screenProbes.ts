import { createContext, createElement, type ReactNode, useContext, useEffect, useLayoutEffect, useRef } from "react";
import { ChronicleTargetContext } from "../../src/conversation/chronicleTarget";

/** Whether the screens render to markup, where order shows, or mount in a stand-in root, where mounting does. */
export const probeMode = { isStatic: false };

/** What mounted and unmounted since the log was last cleared. */
export const mountLog: string[] = [];

type Shown = { readonly name: string; readonly props: Record<string, unknown> };

const standing = new Map<number, string>();
let nextProbe = 0;

/** The screens mounted now, each with what it was given, in a fixed order. */
export const standingScreens = (): ReadonlyArray<string> => [...standing.values()].sort();

/** The props the last probe of a name was given, for calling what a screen would call. */
export const lastProps = new Map<string, Record<string, unknown>>();

/** Whether a parked layer stands above, and whether a header scope above is active. */
export const ParkedContext = createContext(false);
export const ActiveContext = createContext<boolean | null>(null);

const dataOf = (props: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(props)
      .filter(([key, value]) => !["children", "client", "chrome"].includes(key) && typeof value !== "function")
      .filter(([key]) => !["questTabMemory", "tabMemory"].includes(key))
      .sort(([current], [next]) => current.localeCompare(next)),
  );

const describeScreen = ({ name, props }: Shown, extra: Record<string, unknown>) =>
  `${name} ${JSON.stringify({ ...dataOf(props), ...extra })}`;

const useScreenProbe = (name: string, props: Record<string, unknown>): ReactNode => {
  const isParked = useContext(ParkedContext);
  const isActive = useContext(ActiveContext);
  const target = useContext(ChronicleTargetContext);
  const id = useRef<number | null>(null);
  const label = describeScreen({ name, props }, { isActive, isParked, target: target?.messageId ?? null });
  lastProps.set(name, props);
  useEffect(() => {
    mountLog.push(`+${name}`);
    return () => {
      mountLog.push(`-${name}`);
      if (id.current !== null) standing.delete(id.current);
    };
  }, [name]);
  useLayoutEffect(() => {
    id.current ??= nextProbe++;
    standing.set(id.current, label);
  });
  return probeMode.isStatic ? createElement("i", null, label) : null;
};

/** A screen that draws nothing and records that it stands, whether parked, and what it was given. */
export const probeOf = (name: string) => (props: Record<string, unknown>) => useScreenProbe(name, props);

/** react-native's View, as far as the screens use it: it parks what it hides. */
export const ProbeView = ({ children, style }: { children?: ReactNode; style?: { display?: string } }) => {
  const isParked = useContext(ParkedContext);
  return createElement(ParkedContext.Provider, { value: isParked || style?.display === "none" }, children);
};

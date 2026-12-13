import type { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import type { TerminalPanelProps } from "./terminalPanelTypes";
import { type TerminalSessionListener, terminalSessionOf } from "./terminalSession";
import { terminalShellOf } from "./terminalShell";
import { terminalLookOf } from "./terminalTheme";
import { xtermSurfaceOf } from "./xtermSurface";

// Stands in only until the first render has set the listener, which it does before any shell is opened.
const silentListener: TerminalSessionListener = {
  onError: () => {},
  onExit: () => {},
  onNewShell: () => {},
  onReady: () => {},
  onRunningChange: () => {},
};

/** The host's conversation shell, whose output can be attached to the next message from any screen (ADR 0020). */
export function TerminalPanel({
  client,
  id,
  cwd,
  height,
  shouldHideExitBar,
  scope,
  ref,
  onExit,
  onReady,
}: TerminalPanelProps) {
  const styles = useStyles();
  const { colors, style } = useTheme();
  const lookRef = useRef(terminalLookOf(colors, style));
  lookRef.current = terminalLookOf(colors, style);
  const container = useRef<HTMLDivElement>(null);
  const emulator = useRef<Terminal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(true);
  const [generation, setGeneration] = useState(0);
  const listener = useRef<TerminalSessionListener>(null);
  listener.current = {
    onError: setError,
    onExit: (exitCode) => onExit?.(exitCode),
    onNewShell: () => setGeneration((value) => value + 1),
    onReady,
    onRunningChange: setIsRunning,
  };
  const [session] = useState(() => terminalSessionOf(() => listener.current ?? silentListener));
  useImperativeHandle(ref, () => ({ focus: session.focus, run: session.run, snapshot: session.snapshot }), [session]);
  // A new shell deliberately recreates the emulator even when its conversation and folder stay the same.
  // biome-ignore lint/correctness/useExhaustiveDependencies: generation explicitly resets the terminal after its shell exits.
  useEffect(() => {
    const element = container.current;
    if (element === null) return;
    const { surface, terminal } = xtermSurfaceOf(element, lookRef.current);
    emulator.current = terminal;
    const detach = session.attach(terminalShellOf(client, { cwd, id, scope }), surface);
    return () => {
      emulator.current = null;
      detach();
    };
  }, [id, cwd, generation, client, scope, session]);
  // Restyle the live terminal surface in place whenever the active Realm theme changes.
  useEffect(() => {
    if (emulator.current !== null) Object.assign(emulator.current.options, terminalLookOf(colors, style));
  }, [colors, style]);
  return (
    <View style={{ backgroundColor: colors.accentSoft, borderRadius: 8, gap: 4, padding: 8 }}>
      {!isRunning && !shouldHideExitBar && (
        <View style={styles.row}>
          <Text style={{ color: colors.textSecondary }}>Shell exited</Text>
          <Pressable onPress={session.restart}>
            <Text style={{ color: colors.textSecondary }}>New shell</Text>
          </Pressable>
        </View>
      )}
      {error !== null && (
        <Text accessibilityRole="alert" style={{ color: colors.marker }}>
          {error}
        </Text>
      )}
      <section aria-label="Interactive terminal" ref={container} style={{ height: height ?? 160, width: "100%" }} />
    </View>
  );
}

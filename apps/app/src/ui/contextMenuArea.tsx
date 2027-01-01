import {
  type ComponentRef,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Modal, Platform, useWindowDimensions, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { ActionList, type MenuAction } from "./actionMenu";
import { Backdrop } from "./backdrop";
import { contextMenuFrameOf, isContextMenuKey } from "./contextMenuRules";
import { type MenuPlacement, menuPlacementOf } from "./menuPlacement";

const listWidth = 220;

const ContextMenuOpener = createContext<(() => void) | null>(null);

/** Opens the nearest enclosing `ContextMenuArea` on native platforms (e.g. via long-press), or null on web. */
export const useContextMenuOpen = (): (() => void) | null => useContext(ContextMenuOpener);

/**
 * Gives what it wraps a list of actions at the pointer on the web's secondary click, from the keyboard's menu key or
 * Shift+F10, and via `useContextMenuOpen` on native platforms.
 */
export function ContextMenuArea({
  accessibilityLabel,
  actions,
  children,
}: {
  accessibilityLabel: string;
  actions: MenuAction[];
  children: ReactNode;
}) {
  const styles = useStyles();
  const window = useWindowDimensions();
  const area = useRef<ComponentRef<typeof View>>(null);
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);
  const size = useRef(window);
  size.current = window;
  const hasActions = actions.length > 0;
  const close = () => setPlacement(null);

  const openFromMeasured = useCallback(() => {
    area.current?.measureInWindow((x, y, width, height) => {
      setPlacement(menuPlacementOf({ height, width, x, y }, size.current, listWidth));
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web" || !hasActions) return;
    // On the web a view's ref is its element, which React Native's types do not say.
    const node: unknown = area.current;
    if (typeof HTMLElement === "undefined" || !(node instanceof HTMLElement)) return;
    const openFromPointer = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const frame = contextMenuFrameOf({ x: event.clientX, y: event.clientY }, node.getBoundingClientRect());
      setPlacement(menuPlacementOf(frame, size.current, listWidth));
    };
    const openFromKey = (event: KeyboardEvent) => {
      if (!isContextMenuKey(event)) return;
      event.preventDefault();
      event.stopPropagation();
      const frame = contextMenuFrameOf({ x: 0, y: 0 }, node.getBoundingClientRect());
      setPlacement(menuPlacementOf(frame, size.current, listWidth));
    };
    node.addEventListener("contextmenu", openFromPointer);
    node.addEventListener("keydown", openFromKey);
    return () => {
      node.removeEventListener("contextmenu", openFromPointer);
      node.removeEventListener("keydown", openFromKey);
    };
  }, [hasActions]);

  const nativeOpener = Platform.OS !== "web" && hasActions ? openFromMeasured : null;

  return (
    <ContextMenuOpener.Provider value={nativeOpener}>
      <View ref={area}>
        {children}
        {placement !== null && (
          <Modal
            accessibilityLabel={accessibilityLabel}
            animationType="none"
            onRequestClose={close}
            transparent
            visible
          >
            <Backdrop label="Close the menu" onPress={close} />
            <ActionList
              accessibilityLabel={accessibilityLabel}
              actions={actions}
              onClose={close}
              style={[styles.menuList, { position: "absolute", top: "auto" }, placement]}
            />
          </Modal>
        )}
      </View>
    </ContextMenuOpener.Provider>
  );
}

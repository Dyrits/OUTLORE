import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from "react";
import { Modal, Platform, useWindowDimensions, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { ActionList, type MenuAction } from "./actionMenu";
import { Backdrop } from "./backdrop";
import { type MenuPlacement, menuPlacementOf } from "./menuPlacement";

const listWidth = 220;

/**
 * Gives what it wraps a list of actions at the pointer on the web's secondary click, which the keyboard's menu key
 * sends too. It draws nothing of its own until then, and does nothing where there is no such click.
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

  useEffect(() => {
    if (Platform.OS !== "web" || !hasActions) return;
    // On the web a view's ref is its element, which React Native's types do not say.
    const node: unknown = area.current;
    if (typeof HTMLElement === "undefined" || !(node instanceof HTMLElement)) return;
    const open = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const pointer = { height: 0, width: 0, x: event.clientX, y: event.clientY };
      setPlacement(menuPlacementOf(pointer, size.current, listWidth));
    };
    node.addEventListener("contextmenu", open);
    return () => node.removeEventListener("contextmenu", open);
  }, [hasActions]);

  return (
    <View ref={area}>
      {children}
      {placement !== null && (
        <Modal accessibilityLabel={accessibilityLabel} animationType="none" onRequestClose={close} transparent visible>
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
  );
}

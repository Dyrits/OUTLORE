import { type ComponentRef, useContext, useRef, useState } from "react";
import { Modal, useWindowDimensions, type View } from "react-native";
import type { CompanionPickerProps } from "../foundation/companionPickerProps";
import { CompanionsPageLink } from "../foundation/shellContext";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles } from "../foundation/theme";
import { Backdrop } from "../ui/backdrop";
import { type MenuPlacement, menuPlacementOf } from "../ui/menuPlacement";
import { ModelMenu } from "./modelMenu";

/** The room the model menu is placed with. */
const menuWidth = 300;
const menuHeight = 460;

/**
 * A wide window chooses a companion or a model at the composer's button, in a menu (CHG-1090). A card's own control, a
 * panel of its own, or a window with no Companions page keeps the Companions view: then `isOffered` is false.
 */
export function useModelMenu(picker: CompanionPickerProps, hasOwnControl: boolean, onOrderOfUse: () => void) {
  const openCompanions = useContext(CompanionsPageLink);
  const styles = useStyles();
  const local = useLocalStyles();
  const window = useWindowDimensions();
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);
  const button = useRef<ComponentRef<typeof View>>(null);
  const isOffered = openCompanions !== null && picker.presetChoice != null && !hasOwnControl && !picker.panel;
  const close = () => setPlacement(null);
  const open = () =>
    button.current?.measureInWindow((x, y, width, height) =>
      setPlacement(menuPlacementOf({ height, width, x, y }, window, menuWidth, menuHeight)),
    );
  const layer = isOffered && (
    <Modal
      accessibilityLabel="Companion (model)"
      animationType="none"
      onRequestClose={close}
      transparent
      visible={placement !== null}
    >
      <Backdrop label="Close the menu" onPress={close} />
      {placement !== null && (
        <ModelMenu
          {...picker}
          onClose={close}
          onConfigure={openCompanions}
          onOrderOfUse={onOrderOfUse}
          style={[styles.menuList, local.floating, placement]}
        />
      )}
    </Modal>
  );
  return { button, isOffered, isOpen: placement !== null, layer, open };
}

const useLocalStyles = makeThemedStyles(() => ({
  // See `Menu`: `auto` and not an undefined `top`, so a list placed above its button is not pushed out of the window.
  floating: { position: "absolute", top: "auto" },
}));

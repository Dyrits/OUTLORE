type ElementBox = {
  readonly height: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
};

/** Whether a keyboard event asks to open a focused item's context menu. */
export const isContextMenuKey = (event: { readonly key: string; readonly shiftKey: boolean }): boolean =>
  event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");

/** The anchor frame for a context menu: the pointer position, or the element's bounds when opened by keyboard. */
export const contextMenuFrameOf = (
  pointer: { readonly x: number; readonly y: number },
  element: ElementBox,
): { readonly height: number; readonly width: number; readonly x: number; readonly y: number } =>
  // Keyboard-triggered contextmenu events report (0, 0) instead of a pointer coordinate.
  pointer.x === 0 && pointer.y === 0
    ? { height: element.height, width: element.width, x: element.left, y: element.top }
    : { height: 0, width: 0, x: pointer.x, y: pointer.y };

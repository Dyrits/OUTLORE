import { act } from "react";

// A stand-in for the page the focus moves on: elements by id that take the focus while they are drawn, and the key
// listeners of a document. A focus probe mounts on it through createStandInRoot.

/** An element of the stand-in page: it takes the focus while it is drawn, and says whether it still is. */
export type FakeElement = {
  readonly focus: () => void;
  getClientRects: () => readonly unknown[];
  isConnected: boolean;
  isDrawn: boolean;
};

/** A keydown as a listener reads it: where it was typed, and whether an earlier handler took it. */
export type FakeKey = {
  defaultPrevented: boolean;
  key: string;
  preventDefault: () => void;
  shiftKey: boolean;
  stopPropagation: () => void;
  target: unknown;
};

/** The stand-in page: what a test puts on it, and what it hears of the keys typed through it. */
export type FocusPage = {
  /** For each key listener the document took, whether it listens in the capture phase. */
  readonly captures: readonly boolean[];
  /** Takes the stand-in document off the page; whatever listens on it unmounts first. */
  readonly cleanup: () => void;
  /** How many key listeners the document has. */
  readonly listenerCount: () => number;
  /** The document the listeners find: its body holds the focus when nothing else does. */
  readonly document: {
    activeElement: FakeElement | object | null;
    readonly body: object;
    querySelectorAll: (selector: string) => readonly unknown[];
  };
  /** Puts an element on the page under an id; one out of sight takes no focus until it is drawn. */
  readonly put: (id: string, isDrawn?: boolean) => FakeElement;
  /** Types a key through the document's listeners, as an earlier handler left it, and returns the key. */
  readonly press: (key: string, target?: unknown, isTaken?: boolean) => FakeKey;
  /** Types a key with Shift held. */
  readonly pressShifted: (key: string) => FakeKey;
  /** Types an Escape through the document's listeners, and returns the key. */
  readonly pressEscape: (target?: unknown, isTaken?: boolean) => FakeKey;
};

/** Puts a stand-in document on the page, as the document until its cleanup runs. */
export const fakeFocusPage = (): FocusPage => {
  const elements = new Map<string, FakeElement>();
  const listeners = new Set<(event: FakeKey) => void>();
  const captures: boolean[] = [];
  const page = {
    activeElement: null as FakeElement | object | null,
    addEventListener: (_type: string, listener: (event: FakeKey) => void, capture?: boolean) => {
      captures.push(capture === true);
      listeners.add(listener);
    },
    body: {},
    getElementById: (id: string) => elements.get(id) ?? null,
    querySelectorAll: (_selector: string): readonly unknown[] => [],
    removeEventListener: (_type: string, listener: (event: FakeKey) => void) => {
      listeners.delete(listener);
    },
  };
  Reflect.set(globalThis, "document", page);
  const press = (key: string, target: unknown = null, isTaken = false, shiftKey = false): FakeKey => {
    const event: FakeKey = {
      defaultPrevented: isTaken,
      key,
      preventDefault: () => {
        event.defaultPrevented = true;
      },
      shiftKey,
      stopPropagation: () => {},
      target,
    };
    act(() => {
      for (const listener of listeners) listener(event);
    });
    return event;
  };
  return {
    captures,
    cleanup: () => Reflect.deleteProperty(globalThis, "document"),
    document: page,
    listenerCount: () => listeners.size,
    press,
    pressEscape: (target, isTaken) => press("Escape", target, isTaken),
    pressShifted: (key) => press(key, null, false, true),
    put: (id, isDrawn = true) => {
      const element: FakeElement = {
        focus: () => {
          if (element.isDrawn) page.activeElement = element;
        },
        getClientRects: () => (element.isDrawn ? [{}] : []),
        isConnected: true,
        isDrawn,
      };
      elements.set(id, element);
      return element;
    },
  };
};

/** An element a key was typed in that matches whatever selector names it: an input, the terminal, a dialog. */
export const typedIn = (part: string): unknown => ({
  closest: (selector: string) => (selector.includes(part) ? {} : null),
});

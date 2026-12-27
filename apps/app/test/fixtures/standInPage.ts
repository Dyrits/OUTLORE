import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { StyleSheet, View } from "react-native";

// A stand-in for the page a screen is mounted on: the least of a DOM that react-dom draws into, so that a test keeps one
// tree mounted through its effects and prop changes, and reads what it holds. It lays nothing out and hears no events:
// a test calls an element's React handlers, and only a `display: none` hides an element from the focus.

// The class react-native-web gives a hidden view, which is how the page tells what is out of sight.
const hiddenClass = /r-display-\w+/.exec(
  renderToStaticMarkup(createElement(View, { style: StyleSheet.create({ gone: { display: "none" } }).gone })),
)?.[0];

const ignore = () => {};

class PageNode {
  childNodes: PageNode[] = [];
  parentNode: PageNode | null = null;
  nodeValue: string | null = null;
  readonly nodeType: number;
  readonly nodeName: string;
  readonly ownerDocument: unknown;
  constructor(nodeType: number, nodeName: string, ownerDocument: unknown) {
    this.nodeType = nodeType;
    this.nodeName = nodeName;
    this.ownerDocument = ownerDocument;
  }
  addEventListener = ignore;
  removeEventListener = ignore;
  get firstChild(): PageNode | null {
    return this.childNodes[0] ?? null;
  }
  get lastChild(): PageNode | null {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }
  get nextSibling(): PageNode | null {
    const siblings = this.parentNode?.childNodes ?? [];
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }
  appendChild(child: PageNode): PageNode {
    return this.insertBefore(child, null);
  }
  insertBefore(child: PageNode, before: PageNode | null): PageNode {
    child.parentNode?.removeChild(child);
    const index = before === null ? this.childNodes.length : this.childNodes.indexOf(before);
    this.childNodes.splice(index, 0, child);
    child.parentNode = this;
    return child;
  }
  removeChild(child: PageNode): PageNode {
    this.childNodes.splice(this.childNodes.indexOf(child), 1);
    child.parentNode = null;
    return child;
  }
  remove(): void {
    this.parentNode?.removeChild(this);
  }
  contains(other: PageNode | null): boolean {
    return other !== null && (other === this || this.contains(other.parentNode));
  }
  get textContent(): string {
    return this.nodeValue ?? this.childNodes.map((child) => child.textContent).join("");
  }
  set textContent(text: string) {
    if (this.nodeType === 3) {
      this.nodeValue = text;
      return;
    }
    for (const child of [...this.childNodes]) this.removeChild(child);
    if (text !== "") this.appendChild(textNodeOf(text, this.ownerDocument));
  }
}

const textNodeOf = (text: string, ownerDocument: unknown): PageNode => {
  const node = new PageNode(3, "#text", ownerDocument);
  node.nodeValue = text;
  return node;
};

/** An element of the stand-in page. */
export class PageElement extends PageNode {
  readonly attributes = new Map<string, string>();
  readonly style: Record<string, unknown> = {
    removeProperty: ignore,
    setProperty: ignore,
  };
  readonly namespaceURI = "http://www.w3.org/1999/xhtml";
  readonly tagName: string;
  value = "";
  private readonly page: Page;
  constructor(tag: string, page: Page) {
    super(1, tag.toUpperCase(), page);
    this.tagName = tag.toUpperCase();
    this.page = page;
  }
  set defaultValue(text: string) {
    this.value = text;
  }
  setAttribute(name: string, value: unknown): void {
    this.attributes.set(name, String(value));
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }
  set className(names: string) {
    this.setAttribute("class", names);
  }
  get className(): string {
    return this.getAttribute("class") ?? "";
  }
  get id(): string {
    return this.getAttribute("id") ?? "";
  }
  get isConnected(): boolean {
    return this.page.body.contains(this);
  }
  /** Whether the element, or one it lies in, is drawn out of sight. */
  get isHidden(): boolean {
    const isOwnHidden = hiddenClass !== undefined && this.className.split(" ").includes(hiddenClass);
    return (
      isOwnHidden ||
      this.style.display === "none" ||
      (this.parentNode instanceof PageElement && this.parentNode.isHidden)
    );
  }
  getClientRects(): readonly unknown[] {
    return this.isConnected && !this.isHidden ? [{}] : [];
  }
  getBoundingClientRect() {
    return { bottom: 0, height: 0, left: 0, right: 0, top: 0, width: 0, x: 0, y: 0 };
  }
  focus(): void {
    if (this.isConnected && !this.isHidden) this.page.activeElement = this;
  }
  blur(): void {
    if (this.page.activeElement === this) this.page.activeElement = this.page.body;
  }
  /** Every element under this one, in the order the page draws them. */
  elements(): ReadonlyArray<PageElement> {
    return this.childNodes.flatMap((child) => (child instanceof PageElement ? [child, ...child.elements()] : []));
  }
  closest = (): null => null;
  scrollTo = ignore;
  setSelectionRange = ignore;
}

class Page {
  readonly nodeType = 9;
  readonly documentElement: PageElement = new PageElement("html", this);
  readonly head: PageElement = new PageElement("head", this);
  readonly body: PageElement = new PageElement("body", this);
  activeElement: PageElement = this.body;
  addEventListener = ignore;
  removeEventListener = ignore;
  createElement = (tag: string) => new PageElement(tag, this);
  createElementNS = (_namespace: string, tag: string) => new PageElement(tag, this);
  createTextNode = (text: string) => textNodeOf(text, this);
  getElementById = (id: string) => this.body.elements().find((element) => element.id === id) ?? null;
  querySelectorAll = (): readonly PageElement[] => [];
}

/** What React keeps on a drawn element: the props of its latest commit, which hold its handlers. */
export const propsOf = (element: PageElement): Record<string, unknown> => {
  const key = Object.keys(element).find((name) => name.startsWith("__reactProps"));
  return key === undefined ? {} : ((element as unknown as Record<string, Record<string, unknown>>)[key] ?? {});
};

/** Types into a field as the owner would: the field takes the text and says so to what drew it. */
export const typeInto = (field: PageElement, text: string): void => {
  const { onChange } = propsOf(field);
  act(() => {
    field.value = text;
    if (typeof onChange === "function") onChange({ nativeEvent: {}, target: field });
  });
};

/** Presses a button as the owner would, through the handler the web gives it. */
export const press = (button: PageElement): void => {
  const { onClick } = propsOf(button);
  const event = {
    // The web leaves a click with Alt to the browser, so the press says it has none.
    altKey: false,
    currentTarget: button,
    nativeEvent: {},
    preventDefault: ignore,
    stopPropagation: ignore,
    target: button,
  };
  act(() => {
    if (typeof onClick === "function") onClick(event);
  });
};

type Fiber = { readonly memoizedProps: unknown; readonly return: Fiber | null };

/** The value of the nearest context around an element that passes a test, for what only a gesture on the page reaches. */
export const contextValueAround = <Value>(element: PageElement, matches: (value: object) => boolean): Value | null => {
  const key = Object.keys(element).find((name) => name.startsWith("__reactFiber"));
  let fiber = key === undefined ? null : (element as unknown as Record<string, Fiber | null>)[key];
  while (fiber !== null && fiber !== undefined) {
    const { value } = (fiber.memoizedProps ?? {}) as { readonly value?: unknown };
    if (typeof value === "object" && value !== null && matches(value)) return value as Value;
    fiber = fiber.return;
  }
  return null;
};

/** One tree mounted on a stand-in page. */
export type StandInPage = {
  /** The element with this id, or null. */
  readonly byId: (id: string) => PageElement | null;
  /** The element that has the focus; the body when none does. */
  readonly focused: () => PageElement;
  /** Draws or redraws the tree, and runs its effects. */
  readonly render: (node: ReactNode) => void;
  /** Every element drawn that passes a test, in the order the page draws them. */
  readonly select: (matches: (element: PageElement) => boolean) => ReadonlyArray<PageElement>;
  /** Unmounts the tree and takes the page away. */
  readonly unmount: () => void;
};

/** Puts a stand-in page in place of the document, with a root to mount on it. */
export const createStandInPage = (): StandInPage => {
  const page = new Page();
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  Reflect.set(globalThis, "window", {
    addEventListener: ignore,
    HTMLIFrameElement: class {},
    // What react-native-web loads a picture with, such as a Crest's; here none ever arrives.
    Image: class {},
    removeEventListener: ignore,
  });
  Reflect.set(globalThis, "document", page);
  const container = page.createElement("div");
  page.body.appendChild(container);
  const root = createRoot(container as unknown as Element);
  return {
    byId: page.getElementById,
    focused: () => page.activeElement,
    render: (node) => act(() => root.render(node)),
    select: (matches) => page.body.elements().filter(matches),
    unmount: () => {
      act(() => root.unmount());
      Reflect.deleteProperty(globalThis, "document");
    },
  };
};

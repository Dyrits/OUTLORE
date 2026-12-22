import { act, createElement, type ReactNode } from "react";
import { afterEach } from "vitest";
import { ThemeProvider } from "../../src/foundation/theme";
import { flush } from "./fakeRealmHost";
import { createStandInPage, type PageElement, press, propsOf, type StandInPage } from "./standInPage";

const pages: StandInPage[] = [];
afterEach(() => {
  for (const page of pages.splice(0)) page.unmount();
});

/** Mounts a screen on a stand-in page, lets its first reads answer, and unmounts it after the test. */
export const mount = async (node: ReactNode) => {
  const page = createStandInPage();
  pages.push(page);
  page.render(createElement(ThemeProvider, null, node));
  await act(async () => {
    await flush();
  });
  return page;
};

/** The first thing to press that reads this text, or is labelled with it. */
export const buttonOf = (page: StandInPage, text: string): PageElement => {
  // react-native-web draws a Pressable as the element that hears the click, with its label inside.
  const found = page.select(
    (element) =>
      "onClick" in propsOf(element) && (element.textContent === text || element.getAttribute("aria-label") === text),
  )[0];
  if (found === undefined) throw new Error(`No button reads ${text}.`);
  return found;
};

export const fieldOf = (page: StandInPage, label: string): PageElement => {
  const found = page.select((element) => element.getAttribute("aria-label") === label)[0];
  if (found === undefined) throw new Error(`No field is labelled ${label}.`);
  return found;
};

export const shows = (page: StandInPage, text: string) =>
  page.select((element) => element.textContent === text).length > 0;

export const pressTwice = (page: StandInPage, text: string) => {
  press(buttonOf(page, text));
  press(buttonOf(page, text));
};

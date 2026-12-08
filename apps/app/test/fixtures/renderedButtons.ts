import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemeProvider } from "../../src/foundation/theme";

/** A component drawn under the theme as the web markup a test reads. */
export const markupOf = (element: ReactElement): string =>
  renderToStaticMarkup(createElement(ThemeProvider, null, element));

/** How many buttons of a drawn tree open while another is still open, which the web does not allow. */
export const nestedButtonCountOf = (markup: string): number => {
  let openCount = 0;
  let nestedCount = 0;
  for (const [tag] of markup.matchAll(/<\/?button\b/g)) {
    if (tag === "</button") openCount -= 1;
    else {
      if (openCount > 0) nestedCount += 1;
      openCount += 1;
    }
  }
  return nestedCount;
};

/** The accessible names of a drawn tree's buttons, in the order the keyboard reaches them. */
export const buttonLabelsOf = (markup: string): ReadonlyArray<string> =>
  [...markup.matchAll(/<button\b[^>]*?\baria-label="([^"]*)"/g)].map((match) => match[1] ?? "");

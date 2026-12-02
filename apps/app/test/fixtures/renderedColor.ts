import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StyleSheet, Text, View } from "react-native";

/** The text color class react-native-web gave the element whose text is the label, or null when none is found. */
export const colorClassOf = (markup: string, label: string): string | null => {
  const index = markup.indexOf(`>${label}<`);
  if (index < 0) return null;
  const openTag = markup.slice(markup.lastIndexOf("<", index), index);
  return openTag.match(/r-color-[a-z0-9]+/)?.[0] ?? null;
};

/** The class react-native-web gives text painted in the color, to compare a rendered element against. */
export const colorClassFor = (color: string): string | null => {
  const probe = StyleSheet.create({ text: { color } });
  return colorClassOf(renderToStaticMarkup(createElement(Text, { style: probe.text }, "PROBE")), "PROBE");
};

const borderClassIn = (tag: string): string | null => tag.match(/r-borderTopColor-[a-z0-9]+/)?.[0] ?? null;

/** The border color class of the element with the accessible name, or null when none is found. */
export const borderClassOf = (markup: string, name: string): string | null =>
  borderClassIn(markup.match(new RegExp(`<[a-z]+[^>]*aria-label="${name}"[^>]*>`))?.[0] ?? "");

/** The border color class of the element holding the text, or null when none is found. */
export const outlineClassAround = (markup: string, label: string): string | null => {
  const text = markup.lastIndexOf("<", markup.indexOf(`>${label}<`));
  return borderClassIn(markup.slice(markup.lastIndexOf("<", text - 1), text));
};

/** The class react-native-web gives a border painted in the color. */
export const borderClassFor = (color: string): string | null => {
  const probe = StyleSheet.create({ box: { borderColor: color, borderWidth: 1 } });
  return borderClassIn(renderToStaticMarkup(createElement(View, { style: probe.box })));
};

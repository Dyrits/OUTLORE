import { createElement, type ReactNode } from "react";

/** Stands in for `react-native-svg` in tests: each shape renders as the plain SVG element it names, so a screen renders as markup a test can read. */
type ShapeProps = { readonly children?: ReactNode } & Readonly<Record<string, unknown>>;

const shapeOf =
  (tag: string) =>
  ({ children, ...attributes }: ShapeProps) =>
    createElement(tag, attributes, children);

// biome-ignore lint/style/noDefaultExport: the library the code imports has a default export, which this module replaces.
export default shapeOf("svg");
export const Circle = shapeOf("circle");
export const G = shapeOf("g");
export const Line = shapeOf("line");
export const Path = shapeOf("path");
export const Polyline = shapeOf("polyline");
export const Rect = shapeOf("rect");

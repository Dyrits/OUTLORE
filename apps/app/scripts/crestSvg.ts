// The pure part of the Crest import (decision record 0035): it cleans one SVG of the owner's set into the text the app
// draws, and turns the cleaned set into the two generated modules. The set is untrusted data: nothing here runs it.

/** The elements a Crest may use; any other element makes the import fail. */
export const allowedElements: ReadonlySet<string> = new Set([
  "svg",
  "title",
  "defs",
  "linearGradient",
  "stop",
  "filter",
  "feGaussianBlur",
  "clipPath",
  "pattern",
  "g",
  "path",
  "polygon",
  "polyline",
  "rect",
  "circle",
  "ellipse",
  "line",
]);

/** The elements removed from every Crest: the title, and the blur shadow that native drawing may not render. */
const removedElements: ReadonlySet<string> = new Set(["title", "filter", "feGaussianBlur"]);

/** The attributes removed from every element: the app names a Crest itself. */
const removedAttributes: ReadonlySet<string> = new Set(["aria-label", "role"]);

/** The reference of the group that draws the blur shadow. */
const shadowFilter = "url(#outer)";

/** One entry of the set's manifest, as the app keeps it. */
export type CrestEntry = {
  readonly family: string;
  readonly name: string;
  readonly number: number;
  readonly shape: string;
  readonly symbol: string;
};

type SvgNode = {
  readonly attributes: ReadonlyArray<readonly [string, string]>;
  readonly children: ReadonlyArray<SvgNode>;
  readonly name: string;
};

/** A Crest that the import refuses, with the reason. */
export class CrestSvgError extends Error {
  override readonly name = "CrestSvgError";
}

const tokenPattern =
  /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([A-Za-z][\w:.-]*)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<!|<|[^<]+/g;
const attributePattern = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const localReference = /^url\(#([A-Za-z_][\w.-]*)\)$/;
const anyReference = /url\(\s*([^)]*)\)/g;

const attributesOf = (source: string): ReadonlyArray<readonly [string, string]> =>
  Array.from(source.matchAll(attributePattern), (match) => [match[1] ?? "", match[2] ?? match[3] ?? ""] as const);

/** Reads the one element tree of an SVG file; text between elements must be blank. */
const parseSvg = (svg: string): SvgNode => {
  const open: Array<{ attributes: ReadonlyArray<readonly [string, string]>; children: SvgNode[]; name: string }> = [];
  let root: SvgNode | null = null;
  for (const token of svg.matchAll(tokenPattern)) {
    const text = token[0];
    if (text.startsWith("<!--") || text.startsWith("<?")) continue;
    if (text === "<!" || text === "<") throw new CrestSvgError(`markup this import does not read (${text})`);
    if (token[2] === undefined) {
      // A title holds the Crest's name as text; it is removed before anything is written.
      if (text.trim() !== "" && open.at(-1)?.name !== "title") throw new CrestSvgError("text between elements");
      continue;
    }
    const [, closing, name, attributeText, selfClosing] = token;
    if (closing === "/") {
      const current = open.pop();
      if (current === undefined || current.name !== name) throw new CrestSvgError(`</${name}> closes nothing`);
      const node = { attributes: current.attributes, children: current.children, name: current.name };
      const parent = open.at(-1);
      if (parent === undefined) root = node;
      else parent.children.push(node);
      continue;
    }
    if (!allowedElements.has(name ?? "")) throw new CrestSvgError(`the element <${name}> is not allowed`);
    const entry = { attributes: attributesOf(attributeText ?? ""), children: [] as SvgNode[], name: name ?? "" };
    if (selfClosing === "/") {
      const parent = open.at(-1);
      if (parent === undefined) root = { ...entry };
      else parent.children.push({ ...entry });
    } else open.push(entry);
  }
  if (open.length > 0) throw new CrestSvgError(`<${open.at(-1)?.name}> is never closed`);
  if (root === null || root.name !== "svg") throw new CrestSvgError("no svg element");
  return root;
};

const walk = (node: SvgNode, visit: (node: SvgNode) => void): void => {
  visit(node);
  for (const child of node.children) walk(child, visit);
};

/** Fails on any element outside the allow list, any `on*` or `href` attribute, and any `url(` that is not a local id. */
const checkAllowed = (root: SvgNode): ReadonlySet<string> => {
  const ids = new Set<string>();
  walk(root, (node) => {
    for (const [name, value] of node.attributes) if (name === "id") ids.add(value);
    if (!allowedElements.has(node.name)) throw new CrestSvgError(`the element <${node.name}> is not allowed`);
    for (const [name, value] of node.attributes) {
      const lowered = name.toLowerCase();
      if (lowered.startsWith("on")) throw new CrestSvgError(`the attribute ${name} is not allowed`);
      if (lowered === "href" || lowered.endsWith(":href"))
        throw new CrestSvgError(`the attribute ${name} is not allowed`);
      for (const reference of value.matchAll(anyReference)) {
        const match = localReference.exec(`url(${reference[1]?.trim()})`);
        if (match === null) throw new CrestSvgError(`${name} has a reference that is not a local id: ${reference[0]}`);
      }
    }
  });
  walk(root, (node) => {
    for (const [name, value] of node.attributes)
      for (const reference of value.matchAll(anyReference)) {
        const id = reference[1]?.trim().slice(1) ?? "";
        if (!ids.has(id)) throw new CrestSvgError(`${name} names the id ${id}, which the file does not declare`);
      }
  });
  return ids;
};

/** Drops the title, the blur shadow and the names of the art, with everything inside a removed element. */
const withoutExtras = (node: SvgNode): SvgNode => ({
  attributes: node.attributes.filter(([name]) => !removedAttributes.has(name)),
  children: node.children
    .filter(
      (child) =>
        !removedElements.has(child.name) &&
        !child.attributes.some(([name, value]) => name === "filter" && value === shadowFilter),
    )
    .map(withoutExtras),
  name: node.name,
});

const escapeValue = (value: string): string => value.replaceAll('"', "&quot;");

const serialize = (node: SvgNode): string => {
  const attributes = node.attributes.map(([name, value]) => ` ${name}="${escapeValue(value)}"`).join("");
  if (node.children.length === 0) return `<${node.name}${attributes}/>`;
  return `<${node.name}${attributes}>${node.children.map(serialize).join("")}</${node.name}>`;
};

/** Cleans one Crest's SVG: allow-listed, without its shadow and names, every id and reference prefixed `c<number>-`, no blank between tags. */
export const cleanCrestSvg = (svg: string, number: number): string => {
  const root = parseSvg(svg);
  checkAllowed(root);
  const cleaned = withoutExtras(root);
  const remaining = new Set<string>();
  walk(cleaned, (node) => {
    for (const [name, value] of node.attributes) if (name === "id") remaining.add(value);
  });
  walk(cleaned, (node) => {
    for (const [name, value] of node.attributes)
      for (const reference of value.matchAll(anyReference)) {
        const id = reference[1]?.trim().slice(1) ?? "";
        if (!remaining.has(id)) throw new CrestSvgError(`${name} names the id ${id}, which the cleaning removed`);
      }
  });
  const prefix = `c${number}-`;
  const prefixed = (node: SvgNode): SvgNode => ({
    attributes: node.attributes.map(([name, value]) => [
      name,
      name === "id"
        ? `${prefix}${value}`
        : value.replaceAll(anyReference, (_, id: string) => `url(#${prefix}${id.trim().slice(1)})`),
    ]),
    children: node.children.map(prefixed),
    name: node.name,
  });
  return serialize(prefixed(cleaned));
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const textOf = (record: Record<string, unknown>, key: string, position: number): string => {
  const value = record[key];
  if (typeof value !== "string" || value === "") throw new CrestSvgError(`manifest entry ${position} has no ${key}`);
  return value;
};

/** One manifest entry with the path of its SVG file, as the set names it. */
export type ManifestEntry = CrestEntry & { readonly svg: string };

/** Reads the manifest (a list of entries, or an object holding it under `crests`), checking each entry and refusing a repeated number. */
export const manifestEntriesOf = (manifest: unknown): ReadonlyArray<ManifestEntry> => {
  const list = Array.isArray(manifest) ? manifest : isRecord(manifest) ? manifest.crests : null;
  if (!Array.isArray(list)) throw new CrestSvgError("the manifest is not a list of entries");
  const seen = new Set<number>();
  return list.map((entry: unknown, index) => {
    const position = index + 1;
    if (!isRecord(entry)) throw new CrestSvgError(`manifest entry ${position} is not an object`);
    const raw = entry.id;
    const number =
      typeof raw === "number" ? raw : typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
    if (!Number.isInteger(number) || number < 1)
      throw new CrestSvgError(`manifest entry ${position} has no positive whole id`);
    if (seen.has(number)) throw new CrestSvgError(`manifest entry ${position} repeats the number ${number}`);
    seen.add(number);
    return {
      family: textOf(entry, "family", position),
      name: textOf(entry, "name", position),
      number,
      shape: textOf(entry, "shape", position),
      svg: textOf(entry, "svg", position),
      symbol: textOf(entry, "symbol", position),
    };
  });
};

const notice = "// Generated by apps/app/scripts/importCrests.ts from the owner's Crest set; do not edit by hand.";

/** The text of `crestArt.generated.ts`: each Crest's cleaned SVG by number. */
export const crestArtModuleOf = (art: ReadonlyMap<number, string>): string => {
  const rows = [...art]
    .toSorted(([current], [next]) => current - next)
    .map(([number, svg]) => `  ${number}: ${JSON.stringify(svg)},`);
  return `${notice}\n\n/** The cleaned SVG of each Crest, by its number in the set. */\nexport const crestArt: Readonly<Record<number, string>> = {\n${rows.join("\n")}\n};\n`;
};

/** The text of `crestIndex.generated.ts`: each Crest's number, name, family, symbol and shape, by number. */
export const crestIndexModuleOf = (entries: ReadonlyArray<CrestEntry>): string => {
  const rows = entries
    .toSorted((current, next) => current.number - next.number)
    .map(
      ({ family, name, number, shape, symbol }) =>
        `  { family: ${JSON.stringify(family)}, name: ${JSON.stringify(name)}, number: ${number}, shape: ${JSON.stringify(shape)}, symbol: ${JSON.stringify(symbol)} },`,
    );
  return `${notice}\n\n/** One Crest of the set, as the gallery searches it. */\nexport type CrestIndexEntry = {\n  readonly family: string;\n  readonly name: string;\n  readonly number: number;\n  readonly shape: string;\n  readonly symbol: string;\n};\n\n/** Every Crest the app holds. */\nexport const crestIndex: ReadonlyArray<CrestIndexEntry> = [\n${rows.join("\n")}\n];\n`;
};

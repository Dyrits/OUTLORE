// The pure cleaning of one SVG of the owner's Crest set (decision record 0035). The set is untrusted data: the file is
// parsed into a tree, and only what the allow list admits is written back, so nothing it holds is ever run.

/** The elements a Crest may use; any other element makes the import fail. */
const allowedElements: ReadonlySet<string> = new Set([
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

/** The elements removed from every Crest, with what they hold: the title, and the blur shadow that native drawing may not render. */
const removedElements: ReadonlySet<string> = new Set(["title", "filter", "feGaussianBlur"]);

/** The attributes removed from every element: the app names a Crest itself. */
const removedAttributes: ReadonlySet<string> = new Set(["aria-label", "role"]);

/** The id the set's blur shadow group names in its `filter` attribute. */
const shadowFilterId = "outer";

/** One attribute of an element. */
type SvgAttribute = readonly [name: string, value: string];

type SvgNode = {
  readonly attributes: ReadonlyArray<SvgAttribute>;
  readonly children: ReadonlyArray<SvgNode>;
  readonly name: string;
};

type OpenElement = {
  readonly attributes: ReadonlyArray<SvgAttribute>;
  readonly children: SvgNode[];
  readonly name: string;
};

/** A Crest that the import refuses, with the reason. */
export class CrestSvgError extends Error {
  override readonly name = "CrestSvgError";
}

// What the reader admits: a comment, a declaration, a tag whose attributes are all quoted, or text. Anything else (a
// DOCTYPE, CDATA, an unquoted attribute) matches no alternative and fails, because the reader must refuse what it does not understand.
const tokenPattern =
  /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([A-Za-z][\w:.-]*)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<!|<|[^<]+/g;
const attributePattern = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
// Every `url(...)` of a value, in any letter case, for the check that each one names an id of the same file. One with no closing
// parenthesis runs to the end of the value, so that it fails the check instead of slipping past it.
const urlPattern = /url\(\s*([^)]*)(\)|$)/gi;
// What may sit inside `url(...)`: `#id`, bare or quoted.
const localUrlPattern = /^(?:#([\w.-]+)|'#([\w.-]+)'|"#([\w.-]+)")$/;
// Entities and CSS escapes can spell `url(` without writing it, and `@import` loads a sheet: none belongs in a Crest.
const disguisedPattern = /[&\\]|@import/i;

const attributesOf = (source: string): ReadonlyArray<SvgAttribute> =>
  Array.from(source.matchAll(attributePattern), (match): SvgAttribute => [match[1] ?? "", match[2] ?? match[3] ?? ""]);

/** Reads the one element tree of an SVG file; text between elements must be blank, apart from a title's. */
const parseSvg = (svg: string): SvgNode => {
  const open: OpenElement[] = [];
  const roots: SvgNode[] = [];
  const attach = (node: SvgNode) => {
    const parent = open.at(-1);
    if (parent === undefined) roots.push(node);
    else parent.children.push(node);
  };
  for (const token of svg.matchAll(tokenPattern)) {
    const [text, closing, name, attributeText, selfClosing] = token;
    if (text.startsWith("<!--") || text.startsWith("<?")) continue;
    if (text === "<!" || text === "<") throw new CrestSvgError(`markup this import does not read (${text})`);
    if (name === undefined) {
      // A title holds the Crest's name as text; it is removed before anything is written.
      if (text.trim() !== "" && open.at(-1)?.name !== "title") throw new CrestSvgError("text between elements");
      continue;
    }
    if (closing === "/") {
      const element = open.pop();
      if (element === undefined || element.name !== name) throw new CrestSvgError(`</${name}> closes nothing`);
      attach(element);
      continue;
    }
    if (!allowedElements.has(name)) throw new CrestSvgError(`the element <${name}> is not allowed`);
    const element = { attributes: attributesOf(attributeText ?? ""), children: [], name };
    if (selfClosing === "/") attach(element);
    else open.push(element);
  }
  const unclosed = open.at(-1);
  if (unclosed !== undefined) throw new CrestSvgError(`<${unclosed.name}> is never closed`);
  const [root, ...others] = roots;
  if (root === undefined || root.name !== "svg" || others.length > 0)
    throw new CrestSvgError("the file is not one svg element");
  return root;
};

const walk = (node: SvgNode, visit: (node: SvgNode) => void): void => {
  visit(node);
  for (const child of node.children) walk(child, visit);
};

const idsOf = (root: SvgNode): ReadonlyArray<string> => {
  const ids: string[] = [];
  walk(root, (node) => {
    for (const [name, value] of node.attributes) if (name === "id") ids.push(value);
  });
  return ids;
};

/** The id a `url(...)` points at, or undefined when it points anywhere else. */
const localIdOf = (reference: string): string | undefined => {
  const match = localUrlPattern.exec(reference.trim());
  return match?.[1] ?? match?.[2] ?? match?.[3];
};

/** The ids a value points at with `url(...)`; any `url(...)` that is not a local id fails. */
const referencedIdsOf = (name: string, value: string): ReadonlyArray<string> =>
  Array.from(value.matchAll(urlPattern), (match) => {
    const id = match[2] === ")" ? localIdOf(match[1] ?? "") : undefined;
    if (id === undefined) throw new CrestSvgError(`${name} has a reference that is not a local id: ${match[0]}`);
    return id;
  });

const assertReferencesDeclared = (root: SvgNode, ids: ReadonlySet<string>, reason: string): void =>
  walk(root, (node) => {
    for (const [name, value] of node.attributes)
      for (const id of referencedIdsOf(name, value))
        if (!ids.has(id)) throw new CrestSvgError(`${name} names the id ${id}, which ${reason}`);
  });

/** Event handlers, links, styles and base or namespace declarations: nothing a Crest needs, and each can reach outside the file. */
const isForbiddenAttribute = (name: string): boolean => {
  const lowered = name.toLowerCase();
  return (
    lowered.startsWith("on") ||
    lowered === "href" ||
    lowered.endsWith(":href") ||
    lowered === "style" ||
    lowered === "xml:base" ||
    lowered.startsWith("xmlns:")
  );
};

/** Fails on a forbidden or disguised attribute, a repeated id, and any reference that leaves the file or misses its id. */
const checkSafe = (root: SvgNode): void => {
  walk(root, (node) => {
    for (const [name, value] of node.attributes) {
      if (isForbiddenAttribute(name)) throw new CrestSvgError(`the attribute ${name} is not allowed`);
      if (disguisedPattern.test(value))
        throw new CrestSvgError(`${name} holds an entity, an escape or an import: ${value}`);
    }
  });
  const ids = idsOf(root);
  const repeated = ids.find((id, position) => ids.indexOf(id) !== position);
  if (repeated !== undefined) throw new CrestSvgError(`the id ${repeated} is declared twice`);
  assertReferencesDeclared(root, new Set(ids), "the file does not declare");
};

type Change = {
  readonly attributes: (attributes: ReadonlyArray<SvgAttribute>) => ReadonlyArray<SvgAttribute>;
  readonly keeps: (child: SvgNode) => boolean;
};

/** A copy of the tree with each element's attributes changed and the children that `keeps` refuses left out, with what is inside them. */
const rebuilt = (node: SvgNode, change: Change): SvgNode => ({
  attributes: change.attributes(node.attributes),
  children: node.children.filter(change.keeps).map((child) => rebuilt(child, change)),
  name: node.name,
});

const isShadowGroup = (node: SvgNode): boolean =>
  node.attributes.some(([name, value]) => name === "filter" && referencedIdsOf(name, value)[0] === shadowFilterId);

const withoutExtras: Change = {
  attributes: (attributes) => attributes.filter(([name]) => !removedAttributes.has(name)),
  keeps: (child) => !removedElements.has(child.name) && !isShadowGroup(child),
};

/** Gives each id and each reference to one the Crest's number, since all 500 Crests use the same ids. */
const withPrefix = (prefix: string): Change => ({
  attributes: (attributes) =>
    attributes.map(
      ([name, value]): SvgAttribute => [
        name,
        name === "id"
          ? `${prefix}${value}`
          : value.replaceAll(urlPattern, (_, reference: string) => `url(#${prefix}${localIdOf(reference)})`),
      ],
    ),
  keeps: () => true,
});

const serialize = (node: SvgNode): string => {
  const attributes = node.attributes.map(([name, value]) => ` ${name}="${value.replaceAll('"', "&quot;")}"`).join("");
  if (node.children.length === 0) return `<${node.name}${attributes}/>`;
  return `<${node.name}${attributes}>${node.children.map(serialize).join("")}</${node.name}>`;
};

/** Cleans one Crest's SVG: allow-listed, without its shadow and names, every id and reference prefixed `c<number>-`, no blank between tags. */
export const cleanCrestSvg = (svg: string, number: number): string => {
  const root = parseSvg(svg);
  checkSafe(root);
  const cleaned = rebuilt(root, withoutExtras);
  assertReferencesDeclared(cleaned, new Set(idsOf(cleaned)), "the cleaning removed");
  return serialize(rebuilt(cleaned, withPrefix(`c${number}-`)));
};

/** The elements and ids of a Crest's SVG after the import's safety check, which throws on what the import refuses; the app's tests read the shipped set with it. */
export const crestSvgPartsOf = (
  svg: string,
): { readonly elements: ReadonlyArray<string>; readonly ids: ReadonlyArray<string> } => {
  const root = parseSvg(svg);
  checkSafe(root);
  const elements: string[] = [];
  walk(root, (node) => elements.push(node.name));
  return { elements, ids: idsOf(root) };
};

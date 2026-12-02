import { Predicate } from "effect";
import type { ConnectorTool } from "./gateway.ts";

// The declarations a thread reads in Code Mode's tool description, written from each tool's JSON Schema, as Cloudflare's Code Mode does (`generateTypesFromJsonSchema`): a model writes correct calls more often from types than from schemas.
// Only what a model needs is rendered; anything else reads `unknown`.

/** How deep nested objects are written out before they read `unknown`. */
const maxDepth = 4;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  Predicate.isObject(value) && !Array.isArray(value);

const identifierPattern = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/** A property key as TypeScript writes it: bare when it is an identifier, quoted otherwise. */
const keyOf = (key: string) => (identifierPattern.test(key) ? key : JSON.stringify(key));

/** How much of each tool's prose and parameter shape to emit when fitting declarations inside a tool description budget. */
export type DeclarationOptions = {
  /** Maximum characters per property-level JSDoc comment, 0 to omit property comments, or null for no cap. */
  readonly maxPropertyComment?: number | null;
  /** Maximum characters per tool-level JSDoc comment, 0 to omit tool comments, or null for no cap. */
  readonly maxToolComment?: number | null;
  /** Whether to collapse each tool's input object type to `Record<string, unknown>` to save space. */
  readonly shouldCollapseInput?: boolean;
};

/** A description as one line of a `/** *\/` comment, safe to close and optionally capped in length. */
const commentOf = (description: unknown, indent: string, maxLength: number | null = null) => {
  if (maxLength === 0 || typeof description !== "string") return "";
  const normalized = description.trim().replace(/\s+/g, " ").replaceAll("*/", "* /");
  if (normalized === "") return "";
  const text =
    maxLength !== null && normalized.length > maxLength
      ? `${normalized.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`
      : normalized;
  return `${indent}/** ${text} */\n`;
};

const primitiveTypes: Readonly<Record<string, string>> = {
  boolean: "boolean",
  integer: "number",
  null: "null",
  number: "number",
  string: "string",
};

/** The TypeScript type of a JSON Schema. */
export const typeOfSchema = (
  schema: unknown,
  depth = 0,
  indent = "",
  maxPropertyComment: number | null = null,
): string => {
  if (!isRecord(schema)) return "unknown";
  if (Object.hasOwn(schema, "const")) return JSON.stringify(schema.const) ?? "unknown";
  if (Array.isArray(schema.enum) && schema.enum.length > 0)
    return schema.enum.map((value) => JSON.stringify(value) ?? "unknown").join(" | ");
  const variants = Array.isArray(schema.anyOf) ? schema.anyOf : Array.isArray(schema.oneOf) ? schema.oneOf : null;
  if (variants !== null && variants.length > 0)
    return variants.map((variant) => typeOfSchema(variant, depth, indent, maxPropertyComment)).join(" | ");
  if (Array.isArray(schema.type))
    return schema.type.map((type) => typeOfSchema({ ...schema, type }, depth, indent, maxPropertyComment)).join(" | ");
  const type = schema.type;
  if (typeof type === "string" && Object.hasOwn(primitiveTypes, type)) return primitiveTypes[type] ?? "unknown";
  if (type === "array") {
    const item = typeOfSchema(schema.items, depth + 1, indent, maxPropertyComment);
    return item.includes(" ") ? `Array<${item}>` : `${item}[]`;
  }
  if (type === "object" || isRecord(schema.properties)) return objectTypeOf(schema, depth, indent, maxPropertyComment);
  return "unknown";
};

const objectTypeOf = (
  schema: Readonly<Record<string, unknown>>,
  depth: number,
  indent: string,
  maxPropertyComment: number | null,
): string => {
  const properties = isRecord(schema.properties) ? Object.entries(schema.properties) : [];
  if (depth >= maxDepth || properties.length === 0) return "Record<string, unknown>";
  const required = new Set(Array.isArray(schema.required) ? schema.required.filter(Predicate.isString) : []);
  const inner = `${indent}  `;
  const lines = properties.map(([key, property]) => {
    const description = isRecord(property) ? property.description : null;
    const optional = required.has(key) ? "" : "?";
    return `${commentOf(description, inner, maxPropertyComment)}${inner}${keyOf(key)}${optional}: ${typeOfSchema(property, depth + 1, inner, maxPropertyComment)};\n`;
  });
  return `{\n${lines.join("")}${indent}}`;
};

/** A name usable as `connectors.<namespace>.<name>` or `outlore.<name>`: letters, digits, `_` and `$`, not starting with a digit. */
export const identifierOf = (name: string) => {
  const replaced = name.replace(/[^A-Za-z0-9_$]/g, "_");
  return /^[0-9]/.test(replaced) ? `_${replaced}` : replaced;
};

/** Where one connector tool lives in the code: `connectors.<namespace>.<member>`. */
export type Binding = { readonly member: string; readonly namespace: string; readonly tool: ConnectorTool };

/** The `connectors` declaration a thread writes its code against. */
export const declarationOf = (bindings: ReadonlyArray<Binding>, options: DeclarationOptions = {}) => {
  const maxToolComment = options.maxToolComment ?? null;
  const maxPropertyComment = options.maxPropertyComment ?? null;
  const shouldCollapseInput = options.shouldCollapseInput === true;
  const namespaces = new Map<string, Array<Binding>>();
  for (const binding of bindings) {
    const members = namespaces.get(binding.namespace) ?? [];
    members.push(binding);
    namespaces.set(binding.namespace, members);
  }
  const blocks = [...namespaces].map(([namespace, members]) => {
    const lines = members.map(
      ({ member, tool }) =>
        `${commentOf(tool.description, "    ", maxToolComment)}    ${keyOf(member)}(input: ${shouldCollapseInput ? "Record<string, unknown>" : typeOfSchema(tool.inputSchema, 1, "    ", maxPropertyComment)}): Promise<unknown>;\n`,
    );
    return `  ${keyOf(namespace)}: {\n${lines.join("")}  };\n`;
  });
  return `declare const connectors: {\n${blocks.join("")}};`;
};

/** One of Outlore's own tools as Code Mode lists it in the code: `outlore.<name>`. */
export type OwnTool = {
  readonly description: string;
  /** The tool's JSON Schema for its arguments. */
  readonly inputSchema: Readonly<Record<string, unknown>>;
  /** The tool's name, which is also its member of `outlore`. */
  readonly name: string;
};

/** The `outlore` declaration a thread writes its calls to Outlore's own tools against. */
export const ownDeclarationOf = (tools: ReadonlyArray<OwnTool>, options: DeclarationOptions = {}) => {
  const maxToolComment = options.maxToolComment ?? null;
  const maxPropertyComment = options.maxPropertyComment ?? null;
  const shouldCollapseInput = options.shouldCollapseInput === true;
  const lines = tools.map(
    ({ description, inputSchema, name }) =>
      `${commentOf(description, "  ", maxToolComment)}  ${keyOf(identifierOf(name))}(input: ${shouldCollapseInput ? "Record<string, unknown>" : typeOfSchema(inputSchema, 1, "  ", maxPropertyComment)}): Promise<unknown>;\n`,
  );
  return `declare const outlore: {\n${lines.join("")}};`;
};

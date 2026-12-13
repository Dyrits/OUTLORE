import { describe, expect, it } from "vitest";
import { parsedJsonOf } from "../../src/foundation/storedJson";

describe("reading stored JSON", () => {
  it("gives what the text holds", () => {
    expect(parsedJsonOf('{"a":[1]}')).toEqual({ a: [1] });
  });

  it("gives null for no text and for damaged text alike", () => {
    expect(parsedJsonOf(null)).toBeNull();
    expect(parsedJsonOf('{"a":')).toBeNull();
  });
});

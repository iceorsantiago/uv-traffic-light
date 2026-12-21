import { describe, expect, it } from "vitest";
import { entryOf } from "../src/update";

describe("update", () => {
  it("finds the fingerprinted entry in served HTML", () => {
    expect(entryOf('<script type="module" src="/assets/index-AbC123_x.js"></script>')).toBe("/assets/index-AbC123_x.js");
  });
  it("returns null when there is none", () => {
    expect(entryOf("<html></html>")).toBeNull();
  });
});

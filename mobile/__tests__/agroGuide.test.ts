import { AGRO_SECTIONS, EVIDENCE_TAG, PLANTAE_URL, PRISMAB_URL } from "../src/domain/agroGuide";

describe("agronomy guide", () => {
  const items = AGRO_SECTIONS.flatMap((s) => s.items);

  it("tags every item with a known evidence level", () => {
    for (const it of items) expect(Object.keys(EVIDENCE_TAG)).toContain(it.evidence);
  });

  it("separates sourced claims, established facts and team assumptions", () => {
    const kinds = new Set(items.map((i) => i.evidence));
    expect(kinds).toEqual(new Set(["source", "general", "assumed"]));
  });

  it("flags commercial sources and assumptions as warnings, never as validated", () => {
    expect(EVIDENCE_TAG.source.warn).toBe(true);
    expect(EVIDENCE_TAG.assumed.warn).toBe(true);
  });

  it("cites the two reference pages", () => {
    expect(PLANTAE_URL).toMatch(/^https:\/\/plantae\.garden\//);
    expect(PRISMAB_URL).toMatch(/^https:\/\/prismab\.com\//);
  });

  it("has unique section ids and no empty sections", () => {
    const ids = AGRO_SECTIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of AGRO_SECTIONS) expect(s.items.length).toBeGreaterThan(0);
  });
});

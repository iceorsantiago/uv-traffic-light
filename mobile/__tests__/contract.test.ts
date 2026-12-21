/**
 * Parity tests: the TypeScript ports must produce exactly what the Python backend produces.
 * Fixtures come from `python backend/tests/gen_contract_fixtures.py` (pytest guards them too).
 */
import fs from "node:fs";
import path from "node:path";
import { agroAdvice, HEALTH_ES, healthAdvice } from "../src/domain/advice";
import { classify, LEVELS, LIGHTS, LIGHT_ES } from "../src/domain/classification";
import { minutesToBurn } from "../src/domain/exposure";
import { buildWindows } from "../src/domain/planner";

const root = path.resolve(__dirname, "../..");
const fx = JSON.parse(fs.readFileSync(path.join(root, "contract/contract-fixtures.json"), "utf8"));

describe("classification parity", () => {
  it.each(fx.classification as Record<string, any>[])("uvi $uvi -> $key / $light", ({ uvi, key, light }) => {
    const lv = classify(uvi);
    expect([lv.key, lv.light]).toEqual([key, light]);
  });

  it("level table matches the backend", () => {
    expect(
      LEVELS.map((l) => ({ key: l.key, name: l.name, hex: l.hex, who_color: l.whoColor, light: l.light })),
    ).toEqual(fx.levels);
  });

  it("red starts at 6.0 and not before (D-01)", () => {
    expect(classify(5.9).light).toBe("yellow");
    expect(classify(6.0).light).toBe("red");
  });

  it("the light table (word, hex, headline) is the backend's one (D-03, C-03)", () => {
    expect(LIGHTS).toEqual(fx.lights);
    expect(LIGHT_ES.red).toBe("ROJO");
    expect(LIGHTS.yellow.hex).toBe("#F7B500");
  });

  it("rejects negative and NaN", () => {
    expect(() => classify(-0.1)).toThrow(RangeError);
    expect(() => classify(NaN)).toThrow(RangeError);
  });
});

describe("exposure parity", () => {
  it.each(fx.exposure as Record<string, any>[])("uvi $uvi skin $skin -> $minutes", ({ uvi, skin, minutes }) => {
    expect(minutesToBurn(uvi, skin)).toBe(minutes);
  });

  it("rejects an invalid skin type", () => {
    expect(() => minutesToBurn(5, 7)).toThrow(RangeError);
  });
});

describe("planner parity", () => {
  it.each(fx.planner as Record<string, any>[])("$name", ({ hours, windows }) => {
    expect(buildWindows(hours)).toEqual(windows);
  });
});

describe("advice parity", () => {
  it("health advice table matches", () => {
    expect(HEALTH_ES).toEqual(fx.health_advice);
    expect(healthAdvice(9.7)).toBe(fx.health_advice.very_high);
  });

  it.each(fx.agro as Record<string, any>[])("$crop / $stage @ UV $uvi", ({ crop, stage, uvi, expected }) => {
    expect(agroAdvice(uvi, crop, stage)).toEqual(expected);
  });
});

describe("bundled knowledge base", () => {
  it("is identical to backend/app/data/knowledge.json (run npm run sync:knowledge if this fails)", () => {
    const backend = fs.readFileSync(path.join(root, "backend/app/data/knowledge.json"), "utf8");
    const bundled = fs.readFileSync(path.join(root, "mobile/assets/knowledge.json"), "utf8");
    expect(JSON.parse(bundled)).toEqual(JSON.parse(backend));
  });
});

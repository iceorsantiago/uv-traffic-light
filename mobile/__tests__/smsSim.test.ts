import { SMS_EXAMPLES, SMS_MAX_CHARS, simSender, withinSmsLimit } from "../src/domain/smsSim";

describe("SMS simulator helpers", () => {
  it("never builds a sender that looks like a phone number and always has 7+ chars", () => {
    for (const id of ["", "d2ba659c-1111-2222", "x"]) {
      const s = simSender(id);
      expect(s.length).toBeGreaterThanOrEqual(7);
      expect(s.startsWith("app-")).toBe(true);
    }
  });
  it("enforces the 160-char SMS limit", () => {
    expect(withinSmsLimit("a".repeat(SMS_MAX_CHARS))).toBe(true);
    expect(withinSmsLimit("a".repeat(SMS_MAX_CHARS + 1))).toBe(false);
  });
  it("offers the documented commands, including the typo example", () => {
    expect(SMS_EXAMPLES).toEqual(["UV", "HORA", "AYUDA", "UB"]);
  });
});

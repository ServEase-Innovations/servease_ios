import {
  normalizeHousekeepingRoles,
  toProfileInputString,
} from "../src/UserProfile/serviceProviderProfileValues";

describe("service provider profile values", () => {
  it("normalizes API scalar values for native text inputs", () => {
    expect(toProfileInputString(1234567890)).toBe("1234567890");
    expect(toProfileInputString(null)).toBe("");
    expect(toProfileInputString({ value: "unexpected" })).toBe("");
  });

  it("normalizes housekeeping roles from string and object API shapes", () => {
    expect(
      normalizeHousekeepingRoles([
        { role: "cook" },
        { housekeepingRole: "maid" },
        "nanny",
      ])
    ).toEqual(["COOK", "MAID", "NANNY"]);
    expect(normalizeHousekeepingRoles("cook,maid")).toEqual(["COOK", "MAID"]);
  });
});

import { describe, expect, test } from "bun:test";
import { resultIsOk, resultIsNotOk } from "./result";

describe("Result", () => {
  test("creates a successful Result with a value", () => {
    const value = 42;
    const result = resultIsOk(value);

    expect(result.isOk).toBe(true);
    if (result.isOk) {
      expect(result.value).toBe(value);
    }
  });

  test("creates a failed Result with a violation", () => {
    const violation = { kind: "ERROR", message: "An error occurred." };
    const result = resultIsNotOk(violation);

    expect(result.isOk).toBe(false);
    if (!result.isOk) {
      expect(result.violation).toEqual(violation);
    }
  });
});
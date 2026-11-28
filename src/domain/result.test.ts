import { describe, expect, test } from "bun:test";
import { resultValue, resultViolation } from "./result";

describe("Result", () => {
  test("creates a successful Result with a value", () => {
    const value = 42;
    const result = resultValue(value);

    expect(result.isOk).toBe(true);
    if (result.isOk) {
      expect(result.value).toBe(value);
    }
  });

  test("creates a failed Result with a violation", () => {
    const violation = { kind: "ERROR", message: "An error occurred." };
    const result = resultViolation(violation);

    expect(result.isOk).toBe(false);
    if (!result.isOk) {
      expect(result.violation).toEqual(violation);
    }
  });
});
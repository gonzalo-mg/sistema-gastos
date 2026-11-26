import { describe, expect, test } from "bun:test";
import { Amount } from "@/domain/ammount";

function unwrapAmount(cents: number): Amount {
  const result = Amount.createFromCents(cents);
  if (!result.isOk) {
    throw new Error(`Expected valid Amount for ${cents}, got ${result.violation.kind}`);
  }
  return result.value;
}

describe("Amount", () => {
  test("creates a valid Amount for positive safe integers", () => {
    const result = Amount.createFromCents(10_000);

    expect(result.isOk).toBe(true);
    if (result.isOk) {
      expect(result.value).toBeInstanceOf(Amount);
    }
  });

  test.each([
    0,
    -1,
    -10_000,
    12.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ])("rejects invalid cents value: %p", (invalidCents) => {
    const result = Amount.createFromCents(invalidCents);

    expect(result.isOk).toBe(false);
    if (!result.isOk) {
      expect(result.violation.kind).toBe("INVALID_AMOUNT");
      expect(result.violation.message.length).toBeGreaterThan(0);
    }
  });

  test("compares amounts using isGreaterThan, isLessThanOrEqualTo and equals", () => {
    const small = unwrapAmount(5_000);
    const limit = unwrapAmount(10_000);
    const sameLimit = unwrapAmount(10_000);
    const large = unwrapAmount(20_000);

    expect(large.isGreaterThan(limit)).toBe(true);
    expect(limit.isGreaterThan(limit)).toBe(false);
    expect(small.isGreaterThan(limit)).toBe(false);

    expect(small.isLessThanOrEqualTo(limit)).toBe(true);
    expect(limit.isLessThanOrEqualTo(sameLimit)).toBe(true);
    expect(large.isLessThanOrEqualTo(limit)).toBe(false);

    expect(limit.equals(small)).toBe(false);
    expect(limit.equals(sameLimit)).toBe(true);
    expect(limit.equals(large)).toBe(false);
  });
});
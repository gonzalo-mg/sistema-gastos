import { describe, expect, test } from "bun:test";
import { LocalDate } from "@/domain/local-date";

describe("LocalDate", () => {
  test("creates a valid LocalDate for standard and leap-year dates", () => {
    const standard = LocalDate.parse("2026-11-26");
    expect(standard.isOk).toBe(true);
    if (standard.isOk) {
      expect(standard.value.toString()).toBe("2026-11-26");
    }

    const leapDay = LocalDate.parse("2024-02-29");
    expect(leapDay.isOk).toBe(true);
    if (leapDay.isOk) {
      expect(leapDay.value.toString()).toBe("2024-02-29");
    }
  });

  test.each([
    ["", "Date must use YYYY-MM-DD format."],
    ["2026/11/26", "Date must use YYYY-MM-DD format."],
    ["26-11-2026", "Date must use YYYY-MM-DD format."],
    ["2026-11-26T00:00:00Z", "Date must use YYYY-MM-DD format."],
    ["2023-02-29", "Date is not a valid calendar date."],
    ["2023-02-30", "Date is not a valid calendar date."],
    ["2026-04-31", "Date is not a valid calendar date."],
    ["2026-13-01", "Date is not a valid calendar date."],
    ["2026-00-10", "Date is not a valid calendar date."],
  ])("rejects invalid date input %s with expected message", (raw, expectedMessage) => {
    const result = LocalDate.parse(raw);
    expect(result.isOk).toBe(false);
    if (!result.isOk) {
      expect(result.violation.kind).toBe("INVALID_DATE");
      expect(result.violation.message).toBe(expectedMessage);
    }
  });

  test("checks equality with equals", () => {
    const first = LocalDate.parse("2026-05-01");
    const second = LocalDate.parse("2026-05-01");
    const different = LocalDate.parse("2026-05-02");

    expect(first.isOk && second.isOk && different.isOk).toBe(true);
    if (!first.isOk || !second.isOk || !different.isOk) return;

    expect(first.value.equals(second.value)).toBe(true);
    expect(first.value.equals(different.value)).toBe(false);
  });

  test("orders dates with isBefore and isAfter", () => {
    const earlier = LocalDate.parse("2026-05-01");
    const later = LocalDate.parse("2026-05-10");
    const sameAsEarlier = LocalDate.parse("2026-05-01");

    expect(earlier.isOk && later.isOk && sameAsEarlier.isOk).toBe(true);
    if (!earlier.isOk || !later.isOk || !sameAsEarlier.isOk) return;

    expect(earlier.value.isBefore(later.value)).toBe(true);
    expect(later.value.isBefore(earlier.value)).toBe(false);
    expect(earlier.value.isBefore(sameAsEarlier.value)).toBe(false);

    expect(later.value.isAfter(earlier.value)).toBe(true);
    expect(earlier.value.isAfter(later.value)).toBe(false);
    expect(earlier.value.isAfter(sameAsEarlier.value)).toBe(false);
  });
});
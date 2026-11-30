import { describe, expect, it } from "bun:test";
import { ClockTemporal } from "./Clock.Temporal.adapter";
import { LocalDate } from "@/domain/local-date";
import { type Result } from "@/domain/result";

function unwrapOk<T, E>(result: Result<T, E>): T {
  expect(result.isOk).toBe(true);
  if (!result.isOk) {
    throw new Error(`Expected Ok result, got error: ${JSON.stringify(result.value)}`);
  }
  return result.value;
}

describe("ClockTemporal", () => {
  it("returns a valid LocalDate matching Temporal.Now.plainDateISO()", () => {
    const clock = new ClockTemporal();
    const expectedIso = Temporal.Now.plainDateISO().toString();
    const expectedDate = unwrapOk(LocalDate.parse(expectedIso));

    const actualDate = clock.today();

    expect(actualDate).toBeInstanceOf(LocalDate);
    expect(actualDate).toEqual(expectedDate);
  });
});
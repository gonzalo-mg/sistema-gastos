import type { DomainRuleViolation } from "@/domain/domain-rule-violation";
import { resultValue, resultViolation, type Result } from "@/domain/result";

const ISO_CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class LocalDate {
  private constructor(private readonly value: Temporal.PlainDate) { }

  static parse(raw: string): Result<LocalDate, DomainRuleViolation> {
    if (!ISO_CALENDAR_DATE_PATTERN.test(raw)) {
      return resultViolation({
        kind: "INVALID_DATE",
        message: "Date must use YYYY-MM-DD format.",
      });
    }

    try {
      const plainDate = Temporal.PlainDate.from(raw, { overflow: "reject" });//throws error if the date is invalid, e.g. 2023-02-30
      return resultValue(new LocalDate(plainDate));
    } catch {
      return resultViolation({
        kind: "INVALID_DATE",
        message: "Date is not a valid calendar date.",
      });
    }
  }

  equals(other: LocalDate): boolean {
    return this.value.equals(other.value);
  }

  isBefore(other: LocalDate): boolean {
    return Temporal.PlainDate.compare(this.value, other.value) < 0;
  }

  isAfter(other: LocalDate): boolean {
    return Temporal.PlainDate.compare(this.value, other.value) > 0;
  }

  toString(): string {
    return this.value.toString();
  }
}
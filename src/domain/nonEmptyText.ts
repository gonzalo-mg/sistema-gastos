import { type DomainRuleViolation } from "./domain-rule-violation";
import { type Result, resultValue, resultViolation } from "./result";

export type NonEmptyText = string & { readonly __brand: "NonEmptyText" };

export function parseNonEmptyText(
    raw: string,
    emptyViolation: DomainRuleViolation,
): Result<NonEmptyText, DomainRuleViolation> {
    const normalized = raw.trim();
    if (normalized.length === 0) {
        return resultViolation(emptyViolation);
    }
    return resultValue(normalized as NonEmptyText);
}
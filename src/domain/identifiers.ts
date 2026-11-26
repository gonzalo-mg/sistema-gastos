import { resultValue, resultViolation, type Result } from "@/domain/result";
import { DomainRuleViolation } from "@/domain/domain-rule-violation";

// factory function to create identifiers with validation
function createIdentifier<Value extends string>(type: string, id: string): Result<Value, DomainRuleViolation> {
    const normalizedId = id.trim();

    if (!normalizedId) {
        return resultViolation({ kind: "EMPTY_IDENTIFIER", message: `${type} cannot be empty.` });
    }
    return resultValue(normalizedId as Value);
}

// Exported types and functions to create specific identifiers
export type ExpenseId = string & { readonly __brand: "ExpenseId" };

export function createExpenseId(id: string): Result<ExpenseId, DomainRuleViolation> {
    return createIdentifier<ExpenseId>("ExpenseId", id);
}

export type UserId = string & { readonly __brand: "UserId" };

export function createUserId(id: string): Result<UserId, DomainRuleViolation> {
    return createIdentifier<UserId>("UserId", id);
}
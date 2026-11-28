import type { DomainRuleViolation } from "@/domain/domain-rule-violation";
import type { Result } from "@/domain/result";
import { resultValue, resultViolation } from "@/domain/result";

export class Amount {
    private constructor(private readonly cents: number) { }

    static createFromCents(cents: number): Result<Amount, DomainRuleViolation> {
        if (!Number.isSafeInteger(cents) || cents <= 0) {
            return resultViolation({ kind: "INVALID_AMOUNT", message: "Amount must be an integer greater than zero representing cents." });
        }
        return resultValue(new Amount(cents));
    }

    isGreaterThan(other: Amount): boolean {
        return this.cents > other.cents;
    }

    isLessThanOrEqualTo(other: Amount): boolean {
        return this.cents <= other.cents;
    }

    equals(other: Amount): boolean {
        return this.cents === other.cents;
    }

    toString() : string {
        const units = (this.cents/100).toFixed(2)
        return `${units}`
    }

}
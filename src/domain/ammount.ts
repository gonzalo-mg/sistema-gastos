import type { DomainRuleViolation } from "@/domain/domain-rule-violation";
import type { Result } from "@/domain/result";
import { resultIsOk, resultIsNotOk } from "@/domain/result";

export class Amount {
    private constructor(private readonly cents: number) { }

    static createFromCents(cents: number): Result<Amount, DomainRuleViolation> {
        if (!Number.isSafeInteger(cents) || cents <= 0) {
            return resultIsNotOk({ kind: "INVALID_AMOUNT", message: "Amount must be an integer greater than zero representing cents." });
        }
        return resultIsOk(new Amount(cents));
    }

    static createConstantFromCents(cents: number): Amount {
        const constant = Amount.createFromCents(cents);
        if (!constant.isOk) {// lanzar error al iniciar el programa por mala definicion de constante por parte del sistema
            throw new Error(`Constant creation error - ${constant.value.kind} ${cents} - ${constant.value.message}`);
        }
        return constant.value;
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

    toString(): string {
        const units = (this.cents / 100).toFixed(2)
        return `${units}`
    }

}
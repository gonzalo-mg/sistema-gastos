import { type Result, resultIsOk, resultIsNotOk } from "./result";
import { type DomainRuleViolation } from "@/domain/domain-rule-violation"

export type UserRole = "basic" | "manager" | "finance";
export type UserId = string & { readonly __brand: "UserId" };

export function parseUserId(raw: string): Result<UserId, DomainRuleViolation> {
    const normalized = raw.trim();
    if (normalized.length === 0) {
        return resultIsNotOk({
            kind: "EMPTY_IDENTIFIER",
            message: "User id cannot be empty.",
        });
    }
    return resultIsOk(normalized as UserId);
}

export class User {
    private constructor(readonly id: UserId, readonly role: UserRole) { }

    static create(id: UserId, role: UserRole): Result<User, DomainRuleViolation> {
        const userId = parseUserId(id);
        if (!userId.isOk) {
            return resultIsNotOk(userId.value)
        }
        return resultIsOk(new User(userId.value, role));
    }

    equals(other: User): boolean {
        return this.id === other.id;
    }

    isManager(): boolean {
        return this.role === "manager";
    }

    isFinance(): boolean {
        return this.role === "finance";
    }

    getId(): UserId{
        return this.id
    }
}
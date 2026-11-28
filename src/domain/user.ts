import { createIdentifier} from "./identifiers";
import { type Result, resultValue } from "./result";

export type UserId = string & { readonly __brand: "UserId" };
export type UserRole = "basic" | "manager" | "finance";

export class User {
    private constructor(readonly id: UserId, readonly role: UserRole) { }

    static create(role: UserRole): Result<User, never> {
        const id = createIdentifier() as UserId;
        return resultValue(new User(id, role));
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
}
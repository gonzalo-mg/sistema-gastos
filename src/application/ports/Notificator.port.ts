import { ExpenseCategory, ExpenseId } from "@/domain/expense";
import { NonEmptyText } from "@/domain/nonEmptyText";
import { Result } from "@/domain/result";
import { UserId, UserRole } from "@/domain/user";

export interface Notificator {
    notify(msg: ExpenseNotificaction): Promise<Result<void, Error>>;
}

export type ExpenseNotificaction =
    |
    {
        readonly kind: "EXPENSE_PENDING",
        readonly expenseId: ExpenseId,
        readonly category: ExpenseCategory,
        readonly status: "pending",
        readonly requieredRole: UserRole
    }
    |
    {
        readonly kind: "EXPENSE_AUTO_RESOLVED",
        readonly expenseId: ExpenseId,
        readonly category: ExpenseCategory,
        readonly status: "approved" | "rejected",
        readonly resolvedBy: "auto",
        readonly resolutionDescription: NonEmptyText
    }
    |
    {
        readonly kind: "EXPENSE_RESOLVED",
        readonly expenseId: ExpenseId,
        readonly category: ExpenseCategory,
        readonly status: "approved" | "rejected",
        readonly resolvedBy: UserId,
        readonly resolutionDescription: NonEmptyText
    }
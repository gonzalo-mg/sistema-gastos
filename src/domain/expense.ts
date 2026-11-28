import { UserId } from "./user";
import { createIdentifier } from "./identifiers";
import { Amount } from "./ammount";
import { LocalDate } from "./local-date";
import { User } from "./user";
import { type Result, resultValue, resultViolation } from "./result";
import { type DomainRuleViolation } from "./domain-rule-violation";

export type ExpenseId = string & { readonly __brand: "ExpenseId" };
export type ExpenseCategory = "travel" | "meals" | "equipment" | "training" | "personal";
export type ExpenseStatus = "pending" | "approved" | "rejected";

export interface SubmitExpenseInput {
  readonly userId: UserId;
  readonly amount: Amount;
  readonly category: ExpenseCategory;
  readonly description: string;
  readonly submittedAt: LocalDate;
}

interface ExpenseProps {
  readonly expenseId: ExpenseId;
  readonly userId: UserId;
  readonly amount: Amount;
  readonly category: ExpenseCategory;
  readonly description: string;
  readonly submittedAt: LocalDate;
  readonly status: ExpenseStatus;
  readonly resolvedBy: User | null;
  readonly resolvedAt: LocalDate | null;
  readonly resolutionDescription: string | null;
}

export class Expense {
  private constructor(private readonly properties: ExpenseProps) { }

  static submit(input: SubmitExpenseInput): Result<Expense, DomainRuleViolation> {
    const normalizedDescription = input.description.trim();
    if (normalizedDescription.length === 0) {
      return resultViolation({
        kind: "EMPTY_DESCRIPTION",
        message: "Description cannot be empty.",
      });
    }

    return resultValue(
      new Expense({
        expenseId: createIdentifier() as ExpenseId,
        userId: input.userId,
        amount: input.amount,
        category: input.category,
        description: normalizedDescription,
        submittedAt: input.submittedAt,
        status: "pending",
        resolvedBy: null,
        resolvedAt: null,
        resolutionDescription: null,
      }),
    );
  }

  reject(
    resolvedBy: User,
    resolutionDescription: string,
    resolvedAt: LocalDate,
  ): Result<Expense, DomainRuleViolation> {
    if (this.properties.status !== "pending") {
      return resultViolation({
        kind: "EXPENSE_ALREADY_RESOLVED",
        message: "Expense already resolved.",
      });
    }

    if (this.properties.userId === resolvedBy.id) {
      return resultViolation({
        kind: "SELF_RESOLUTION_NOT_ALLOWED",
        message: "The user who submitted the expense cannot resolve it.",
      });
    }

    const normalizedReason = resolutionDescription.trim();
    if (normalizedReason.length === 0) {
      return resultViolation({
        kind: "MISSING_REJECTION_REASON",
        message: "Rejection reason cannot be empty.",
      });
    }

    return resultValue(
      new Expense({
        ...this.properties,
        status: "rejected",
        resolutionDescription: normalizedReason,
        resolvedBy,
        resolvedAt,
      }),
    );
  }
}
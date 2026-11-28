import { User, type UserId } from "./user";
import { createIdentifier } from "./identifiers";
import { Amount } from "./ammount";
import { LocalDate } from "./local-date";
import { type Result, resultValue, resultViolation } from "./result";
import { type DomainRuleViolation } from "./domain-rule-violation";
import { type NonEmptyText } from "./nonEmptyText";

export type ExpenseId = string & { readonly __brand: "ExpenseId" };
export type ExpenseCategory = "travel" | "meals" | "equipment" | "training" | "personal";
export type ExpenseStatus = "pending" | "approved" | "rejected";

export interface SubmitExpenseInput {
  readonly submitedBy: User;
  readonly amount: Amount;
  readonly category: ExpenseCategory;
  readonly description: NonEmptyText;
  readonly submittedAt: LocalDate;
}

interface ExpenseProps {
  readonly expenseId: ExpenseId;
  readonly submitedBy: User;
  readonly amount: Amount;
  readonly category: ExpenseCategory;
  readonly description: NonEmptyText;
  readonly submittedAt: LocalDate;
  readonly status: ExpenseStatus;
  readonly resolvedBy: User | null;
  readonly resolvedAt: LocalDate | null;
  readonly resolutionDescription: NonEmptyText | null;
}

export class Expense {
  private constructor(private readonly properties: ExpenseProps) { }

  static submit(input: SubmitExpenseInput): Result<Expense, DomainRuleViolation> {
    
    return resultValue(
      new Expense({
        expenseId: createIdentifier() as ExpenseId,
        submitedBy: input.submitedBy,
        amount: input.amount,
        category: input.category,
        description: input.description,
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
    resolutionDescription: NonEmptyText,
    resolvedAt: LocalDate,
  ): Result<Expense, DomainRuleViolation> {
    if (this.properties.status !== "pending") {
      return resultViolation({
        kind: "EXPENSE_ALREADY_RESOLVED",
        message: "Expense already resolved.",
      });
    }

    if (this.properties.submitedBy.equals(resolvedBy)) {
      return resultViolation({
        kind: "SELF_RESOLUTION_NOT_ALLOWED",
        message: "The user who submitted the expense cannot resolve it.",
      });
    }

    return resultValue(
      new Expense({
        ...this.properties,
        status: "rejected",
        resolutionDescription,
        resolvedBy,
        resolvedAt,
      }),
    );
  }

  approve(
    resolvedBy: User,
    resolutionDescription: NonEmptyText,
    resolvedAt: LocalDate,
  ): Result<Expense, DomainRuleViolation> {
    if (this.properties.status !== "pending") {
      return resultViolation({
        kind: "EXPENSE_ALREADY_RESOLVED",
        message: "Expense already resolved.",
      });
    }

    if (this.properties.submitedBy.equals(resolvedBy)) {
      return resultViolation({
        kind: "SELF_RESOLUTION_NOT_ALLOWED",
        message: "The user who submitted the expense cannot resolve it.",
      });
    }

    return resultValue(
      new Expense({
        ...this.properties,
        status: "approved",
        resolutionDescription,
        resolvedBy,
        resolvedAt,
      }),
    );
  }
}
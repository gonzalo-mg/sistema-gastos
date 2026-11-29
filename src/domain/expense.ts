import { User, type UserId } from "./user";
import { createIdentifier } from "./identifiers";
import { Amount } from "./ammount";
import { LocalDate } from "./local-date";
import { type Result, resultIsOk, resultIsNotOk } from "./result";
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
  readonly resolvedBy: User | null | "auto";
  readonly resolvedAt: LocalDate | null;
  readonly resolutionDescription: NonEmptyText | null;
}

function createConstantAmountFromCents(cents: number): Amount {
  const created = Amount.createFromCents(cents);
  if (!created.isOk) {
    throw new Error(`Invalid amount constant (${cents} cents): ${created.violation.message}`);
  }
  return created.value;
}
const EXPENSE_AUTO_APPROVAL_AMOUNT_LIMIT = createConstantAmountFromCents(10000); // 100 lereles
const EXPENSE_MANAGER_APPROVAL_AMOUNT_LIMIT = createConstantAmountFromCents(100000); // 1000 lereles
const EXPENSE_AUTO_APPROVAL_BANED_CATEGORIES: ExpenseCategory[] = ["personal"];

export class Expense {
  private constructor(private readonly properties: ExpenseProps) { }

  static submit(input: SubmitExpenseInput): Result<Expense, DomainRuleViolation> {

    // resoluciones automáticas
    if (EXPENSE_AUTO_APPROVAL_BANED_CATEGORIES.includes(input.category)) {
      return resultIsOk(
        new Expense({
          expenseId: createIdentifier() as ExpenseId,
          submitedBy: input.submitedBy,
          amount: input.amount,
          category: input.category,
          description: input.description,
          submittedAt: input.submittedAt,
          status: "rejected",
          resolvedBy: "auto",
          resolvedAt: input.submittedAt,
          resolutionDescription: `Automatically rejected due to banned category: ${input.category}.` as NonEmptyText,
        }),
      );
    }

    if (input.amount.isLessThanOrEqualTo(EXPENSE_AUTO_APPROVAL_AMOUNT_LIMIT)) {
      return resultIsOk(
        new Expense({
          expenseId: createIdentifier() as ExpenseId,
          submitedBy: input.submitedBy,
          amount: input.amount,
          category: input.category,
          description: input.description,
          submittedAt: input.submittedAt,
          status: "approved",
          resolvedBy: "auto",
          resolvedAt: input.submittedAt,
          resolutionDescription: `Automatically approved due to low amount (${input.amount.toString()}).` as NonEmptyText,
        }),
      );
    }

    return resultIsOk(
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

  checkResolvability(resolvedBy: User): Result<boolean, DomainRuleViolation> {
    if (this.properties.status !== "pending") {
      return resultIsNotOk({
        kind: "EXPENSE_ALREADY_RESOLVED",
        message: "Expense already resolved.",
      });
    } else if (this.properties.submitedBy.equals(resolvedBy)) {
      return resultIsNotOk({
        kind: "SELF_RESOLUTION_NOT_ALLOWED",
        message: "User can not resolve its own expense.",
      });
    }
    else if (
      this.properties.amount.isGreaterThan(EXPENSE_MANAGER_APPROVAL_AMOUNT_LIMIT)
      &&
      !resolvedBy.isFinance()
    ) {
      return resultIsNotOk({
        kind: "ROLE_NOT_ALLOWED",
        message: `Expense amounts over ${EXPENSE_MANAGER_APPROVAL_AMOUNT_LIMIT.toString()} can only be resolved by a finance user.`
      })
    } else if (
      this.properties.amount.isGreaterThan(EXPENSE_AUTO_APPROVAL_AMOUNT_LIMIT)
      &&
      !(resolvedBy.isManager() || resolvedBy.isFinance())
    ) {
      return resultIsNotOk({
        kind: "ROLE_NOT_ALLOWED",
        message: `Expense amounts over ${EXPENSE_AUTO_APPROVAL_AMOUNT_LIMIT.toString()} can only be resolved by a manager or finance user.`
      })
    }
    else return resultIsOk(true);
  }

  reject(
    resolvedBy: User,
    resolutionDescription: NonEmptyText,
    resolvedAt: LocalDate,
  ): Result<Expense, DomainRuleViolation> {

    const resolvability = this.checkResolvability(resolvedBy)
    if (!resolvability.isOk) {
      return resolvability
    }

    return resultIsOk(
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

    const resolvability = this.checkResolvability(resolvedBy)
    if (!resolvability.isOk) {
      return resolvability
    }

    return resultIsOk(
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
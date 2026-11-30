import { User, UserRole } from "./user";
import { Amount } from "./ammount";
import { LocalDate } from "./local-date";
import { type Result, resultIsOk, resultIsNotOk } from "./result";
import { type DomainRuleViolation } from "./domain-rule-violation";
import { type NonEmptyText } from "./nonEmptyText";

const EXPENSE_AUTO_APPROVAL_AMOUNT_LIMIT = Amount.createConstantFromCents(10000); // 100 lereles
const EXPENSE_MANAGER_APPROVAL_AMOUNT_LIMIT = Amount.createConstantFromCents(100000); // 1000 lereles
const EXPENSE_AUTO_APPROVAL_BANED_CATEGORIES: readonly ExpenseCategory[] = ["personal"] as const;

export type ExpenseCategory = "travel" | "meals" | "equipment" | "training" | "personal";
export type ExpenseStatus = "pending" | "approved" | "rejected";
export type ExpenseId = string & { readonly __brand: "ExpenseId" };

export function parseExpenseId(raw: string): Result<ExpenseId, DomainRuleViolation> {
  const normalized = raw.trim();
  if (normalized.length === 0) {
    return resultIsNotOk({
      kind: "EMPTY_IDENTIFIER",
      message: "Expense id cannot be empty.",
    });
  }

  return resultIsOk(normalized as ExpenseId);
}

interface CreateExpenseInput {
  readonly expenseId: ExpenseId;
  readonly submittedBy: User;
  readonly amount: Amount;
  readonly category: ExpenseCategory;
  readonly description: NonEmptyText;
  readonly submittedAt: LocalDate;
}

export interface ExpenseProps {
  readonly expenseId: ExpenseId;
  readonly submittedBy: User;
  readonly amount: Amount;
  readonly category: ExpenseCategory;
  readonly description: NonEmptyText;
  readonly submittedAt: LocalDate;
  readonly status: ExpenseStatus;
  readonly resolvedBy: User | null | "auto";
  readonly resolvedAt: LocalDate | null;
  readonly resolutionDescription: NonEmptyText | null;
}

export class Expense {
  private constructor(private readonly properties: ExpenseProps) { }

  static create(input: CreateExpenseInput): Result<Expense, DomainRuleViolation> {

    // resoluciones automáticas
    if (EXPENSE_AUTO_APPROVAL_BANED_CATEGORIES.includes(input.category)) {
      return resultIsOk(
        new Expense({
          expenseId: input.expenseId,
          submittedBy: input.submittedBy,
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
          expenseId: input.expenseId,
          submittedBy: input.submittedBy,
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
        expenseId: input.expenseId,
        submittedBy: input.submittedBy,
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

  checkResolvability(resolvedBy: User): Result<true, DomainRuleViolation> {
    const neededRole = this.requiredRole()
    if (!this.isPending()) {
      return resultIsNotOk({
        kind: "EXPENSE_ALREADY_RESOLVED",
        message: "Expense already resolved.",
      });
    } else if (this.properties.submittedBy.equals(resolvedBy)) {
      return resultIsNotOk({
        kind: "SELF_RESOLUTION_NOT_ALLOWED",
        message: "User can not resolve its own expense.",
      });
    }
    else if (
      neededRole === "finance"
      &&
      !resolvedBy.isFinance()
    ) {
      return resultIsNotOk({
        kind: "ROLE_NOT_ALLOWED",
        message: `Expense amounts over ${EXPENSE_MANAGER_APPROVAL_AMOUNT_LIMIT.toString()} can only be resolved by a finance user.`
      })
    } else if (
      neededRole === "manager"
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

  toSnapshot(): ExpenseProps {
    return { ...this.properties }
  }

  isPending(): boolean {
    return this.properties.status === "pending";
  }

  requiredRole(): UserRole | null {
    if (!this.isPending()) {
      return null
    }

    if (this.properties.amount.isGreaterThan(EXPENSE_MANAGER_APPROVAL_AMOUNT_LIMIT)) {
      return "finance"
    }

    if (this.properties.amount.isGreaterThan(EXPENSE_AUTO_APPROVAL_AMOUNT_LIMIT)) {
      return "manager"
    }

    return null
  }

  getId(): ExpenseId {
    return this.properties.expenseId
  }

  getCategory(): ExpenseCategory {
    return this.properties.category
  }

  getStatus(): ExpenseStatus {
    return this.properties.status
  }

  getResolvedBy(): User | null | "auto" {
    if (this.isPending()) { return null }
    else return this.properties.resolvedBy
  }

  getResolutionDescription(): null | NonEmptyText {
    if (this.isPending()) { return null }
    else return this.properties.resolutionDescription
  }

  getSubmittedAt(): LocalDate {
    return this.properties.submittedAt
  }

  getResolvedAt(): LocalDate | null {
    if (this.isPending()) { return null }
    else return this.properties.resolvedAt
  }
}
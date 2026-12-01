
import { type Expense, type ExpenseId } from "@/domain/expense";
import { type Clock } from "../ports/Clock.port";
import { type ExpensePersistence } from "../ports/ExpensePersistance.port";
import { type UserPersistence } from "../ports/UserPersistance.port";
import { type Notificator } from "../ports/Notificator.port";
import { type UserId } from "@/domain/user";
import { type NonEmptyText } from "@/domain/nonEmptyText";
import { type Result, resultIsNotOk, resultIsOk } from "@/domain/result";
import { type DomainRuleViolation } from "@/domain/domain-rule-violation";
import { type ApplicationError } from "./application-errors";
import { saveAndNotify } from "./save-and-notify-expense";

interface RejectExpenseDependencies {
  readonly clock: Clock;
  readonly notificator: Notificator;
  readonly expenseRepo: ExpensePersistence;
  readonly userRepo: UserPersistence;
}

export interface RejectExpenseInput {
  readonly expenseId: ExpenseId;
  readonly resolverId: UserId;
  readonly resolutionDescription: NonEmptyText;
}

export class RejectExpense {
  constructor(private readonly deps: RejectExpenseDependencies) {}

  async execute(
    input: RejectExpenseInput,
  ): Promise<Result<Expense, DomainRuleViolation | ApplicationError | Error>> {
    const expense = await this.deps.expenseRepo.loadById(input.expenseId);
    if (!expense.isOk) {
      return resultIsNotOk(expense.value);
    }
    if (expense.value === null) {
      return resultIsNotOk({
        kind: "NOT_FOUND",
        message: `Did not find expense with id ${input.expenseId}.`,
      });
    }

    const resolvedBy = await this.deps.userRepo.loadById(input.resolverId);
    if (!resolvedBy.isOk) {
      return resultIsNotOk(resolvedBy.value);
    }
    if (resolvedBy.value === null) {
      return resultIsNotOk({
        kind: "NOT_FOUND",
        message: `Did not find user with id ${input.resolverId}.`,
      });
    }

    const rejection = expense.value.reject(
      resolvedBy.value,
      input.resolutionDescription,
      this.deps.clock.today(),
    );
    if (!rejection.isOk) {
      return resultIsNotOk(rejection.value);
    }

    const effect = await saveAndNotify(
      this.deps.expenseRepo,
      this.deps.notificator,
      rejection.value,
    );
    if (!effect.isOk) {
      return resultIsNotOk(effect.value);
    }

    return resultIsOk(rejection.value);
  }
}
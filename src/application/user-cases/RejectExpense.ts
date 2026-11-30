import { Expense, type ExpenseId } from "@/domain/expense";
import { Clock } from "../ports/Clock.port";
import { ExpensePersistence } from "../ports/ExpensePersistance.port";
import { Notificator } from "../ports/Notificator.port";
import { User } from "@/domain/user";
import { NonEmptyText } from "@/domain/nonEmptyText";
import { Result, resultIsNotOk, resultIsOk } from "@/domain/result";
import { DomainRuleViolation } from "@/domain/domain-rule-violation";
import { ApplicationError } from "./application-errors";

interface RejectExpenseDependencies {
    readonly clock: Clock;
    readonly notificator: Notificator;
    readonly repo: ExpensePersistence;
}

export interface RejectExpenseInput {
    readonly expenseId: ExpenseId
    readonly resolvedBy: User;
    readonly resolutionDescription: NonEmptyText;
}

export class RejectExpense {
    constructor(private readonly deps: RejectExpenseDependencies) { }

    async execute(input: RejectExpenseInput): Promise<Result<Expense, DomainRuleViolation | ApplicationError | Error>> {
        const expense = await this.deps.repo.loadById(input.expenseId)
        if (!expense.isOk) {
            return resultIsNotOk(expense.value)
        }
        if (expense.value === null) {
            return resultIsNotOk({ kind: "NOT_FOUND", message: `Did not find expense with id ${input.expenseId}.` })
        }
        const rejection = expense.value.reject(input.resolvedBy, input.resolutionDescription, this.deps.clock.today())
        if (!rejection.isOk) {
            return resultIsNotOk(rejection.value)
        }
        const saved = await this.deps.repo.save(rejection.value)
        if (!saved.isOk) {
            return resultIsNotOk(saved.value);
            //throw new Error("Error: expense submission saving operation failed.")
        }
        const notified = await this.deps.notificator.notify(rejection.value.toSnapshot())
        if (!notified.isOk) {
            return resultIsNotOk(notified.value);
            //throw new Error("Error: expense submission notifying operation failed.")
        }
        return resultIsOk(rejection.value)
    }
}
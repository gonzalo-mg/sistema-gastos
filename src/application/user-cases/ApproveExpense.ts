import { Expense, type ExpenseId } from "@/domain/expense";
import { Clock } from "../ports/Clock.port";
import { ExpensePersistence } from "../ports/ExpensePersistance.port";
import { Notificator } from "../ports/Notificator.port";
import { User } from "@/domain/user";
import { NonEmptyText } from "@/domain/nonEmptyText";
import { Result, resultIsNotOk, resultIsOk } from "@/domain/result";
import { DomainRuleViolation } from "@/domain/domain-rule-violation";
import { ApplicationError } from "./application-errors";
import { saveAndNotify } from "./save-and-notify-expense";

interface ApproveExpenseDependencies {
    readonly clock: Clock;
    readonly notificator: Notificator;
    readonly repo: ExpensePersistence;
}

export interface ApproveExpenseInput {
    readonly expenseId: ExpenseId
    readonly resolvedBy: User;
    readonly resolutionDescription: NonEmptyText;
}

export class ApproveExpense {
    constructor(private readonly deps: ApproveExpenseDependencies) { }

    async execute(input: ApproveExpenseInput): Promise<Result<Expense, DomainRuleViolation | ApplicationError | Error>> {
        const expense = await this.deps.repo.loadById(input.expenseId)
        if (!expense.isOk) {
            return resultIsNotOk(expense.value)
        }
        if (expense.value === null) {
            return resultIsNotOk({ kind: "NOT_FOUND", message: `Did not find expense with id ${input.expenseId}.` })
        }
        const approval = expense.value.approve(input.resolvedBy, input.resolutionDescription, this.deps.clock.today())
        if (!approval.isOk) {
            return resultIsNotOk(approval.value)
        }

        const effect = await saveAndNotify(this.deps.repo, this.deps.notificator, approval.value);
        if (!effect.isOk) {
            return resultIsNotOk(effect.value);
        }
        return resultIsOk(approval.value)
    }
}
import { Expense, type ExpenseId } from "@/domain/expense";
import { Clock } from "../ports/Clock.port";
import { ExpensePersistence } from "../ports/ExpensePersistance.port";
import { Notificator } from "../ports/Notificator.port";
import { type UserId } from "@/domain/user";
import { NonEmptyText } from "@/domain/nonEmptyText";
import { Result, resultIsNotOk, resultIsOk } from "@/domain/result";
import { DomainRuleViolation } from "@/domain/domain-rule-violation";
import { ApplicationError } from "./application-errors";
import { saveAndNotify } from "./save-and-notify-expense";
import { UserPersistence } from "../ports/UserPersistance.port";

interface ApproveExpenseDependencies {
    readonly clock: Clock;
    readonly notificator: Notificator;
    readonly expenseRepo: ExpensePersistence;
    readonly userRepo: UserPersistence;
}

export interface ApproveExpenseInput {
    readonly expenseId: ExpenseId
    readonly resolverId: UserId;
    readonly resolutionDescription: NonEmptyText;
}

export class ApproveExpense {
    constructor(private readonly deps: ApproveExpenseDependencies) { }

    async execute(input: ApproveExpenseInput): Promise<Result<Expense, DomainRuleViolation | ApplicationError | Error>> {
        const expense = await this.deps.expenseRepo.loadById(input.expenseId)
        if (!expense.isOk) {
            return resultIsNotOk(expense.value)
        }
        if (expense.value === null) {
            return resultIsNotOk({ kind: "NOT_FOUND", message: `Did not find expense with id ${input.expenseId}.` })
        }
        const resolvedBy = await this.deps.userRepo.loadById(input.resolverId)
        if (!resolvedBy.isOk) {
            return resultIsNotOk(resolvedBy.value)
        }
        if (resolvedBy.value === null) {
            return resultIsNotOk({ kind: "NOT_FOUND", message: `Did not find user with id ${input.resolverId}.` })
        }
        const approval = expense.value.approve(resolvedBy.value, input.resolutionDescription, this.deps.clock.today())
        if (!approval.isOk) {
            return resultIsNotOk(approval.value)
        }

        const effect = await saveAndNotify(this.deps.expenseRepo, this.deps.notificator, approval.value);
        if (!effect.isOk) {
            return resultIsNotOk(effect.value);
        }
        return resultIsOk(approval.value)
    }
}
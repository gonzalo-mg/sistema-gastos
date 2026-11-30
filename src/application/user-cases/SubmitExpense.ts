import { User } from '@/domain/user'
import { Expense, parseExpenseId, type ExpenseCategory } from '@/domain/expense'
import { type NonEmptyText } from '@/domain/nonEmptyText'
import { Result, resultIsOk, resultIsNotOk } from '@/domain/result'
import { Amount } from '@/domain/ammount'
import { IdGenerator } from '@/application/ports/IdGenerator.port'
import { Clock } from "@/application/ports/Clock.port";
import { ExpensePersistence } from '@/application/ports/ExpensePersistance.port'
import { Notificator } from '@/application/ports/Notificator.port'
import { DomainRuleViolation } from '@/domain/domain-rule-violation';

interface SubmitExpenseDependencies {
    readonly idGenerator: IdGenerator;
    readonly clock: Clock;
    readonly repo: ExpensePersistence;
    readonly notificator: Notificator;
}

export interface SubmitExpenseInput {
    readonly submittedBy: User;
    readonly amount: Amount
    readonly category: ExpenseCategory;
    readonly description: NonEmptyText;
}

export class SubmitExpense {
    constructor(private readonly deps: SubmitExpenseDependencies) { }

    async execute(input: SubmitExpenseInput): Promise<Result<Expense, DomainRuleViolation | Error>> {
        // create expense object
        const submittedAt = this.deps.clock.today();
        const id = parseExpenseId(this.deps.idGenerator.createId());
        if (!id.isOk) {
            return resultIsNotOk(id.value)
        }
        const expense = Expense.create({ ...input, expenseId: id.value, submittedAt })

        if (!expense.isOk) {
            return resultIsNotOk(expense.value)
        }
        const saved = await this.deps.repo.save(expense.value)
        if (!saved.isOk) {
            return resultIsNotOk(saved.value);
            //throw new Error("Error: expense submission saving operation failed.")
        }
        const notified = await this.deps.notificator.notify(expense.value.toSnapshot())
        if (!notified.isOk) {
            return resultIsNotOk(notified.value);
            //throw new Error("Error: expense submission notifying operation failed.")
        }
        return resultIsOk(expense.value)
    }
}
import { type UserId } from "@/domain/user";
import { Expense, parseExpenseId, type ExpenseCategory } from "@/domain/expense";
import { type NonEmptyText } from "@/domain/nonEmptyText";
import { type Result, resultIsOk, resultIsNotOk } from "@/domain/result";
import { type Amount } from "@/domain/ammount";
import { type IdGenerator } from "@/application/ports/IdGenerator.port";
import { type Clock } from "@/application/ports/Clock.port";
import { type ExpensePersistence } from "@/application/ports/ExpensePersistance.port";
import { type UserPersistence } from "@/application/ports/UserPersistance.port";
import { type Notificator } from "@/application/ports/Notificator.port";
import { type DomainRuleViolation } from "@/domain/domain-rule-violation";
import { type ApplicationError } from "./application-errors";
import { saveAndNotify } from "./save-and-notify-expense";

interface SubmitExpenseDependencies {
    readonly idGenerator: IdGenerator;
    readonly clock: Clock;
    readonly expenseRepo: ExpensePersistence;
    readonly userRepo: UserPersistence;
    readonly notificator: Notificator;
}

export interface SubmitExpenseInput {
    readonly submitterId: UserId;
    readonly amount: Amount;
    readonly category: ExpenseCategory;
    readonly description: NonEmptyText;
}

export class SubmitExpense {
    constructor(private readonly deps: SubmitExpenseDependencies) {}

    async execute(
        input: SubmitExpenseInput,
    ): Promise<Result<Expense, DomainRuleViolation | ApplicationError | Error>> {
        const submitter = await this.deps.userRepo.loadById(input.submitterId);
        if (!submitter.isOk) {
            return resultIsNotOk(submitter.value);
        }
        if (submitter.value === null) {
            return resultIsNotOk({
                kind: "NOT_FOUND",
                message: `Did not find user with id ${input.submitterId}.`,
            });
        }

        const submittedAt = this.deps.clock.today();
        const id = parseExpenseId(this.deps.idGenerator.createId());
        if (!id.isOk) {
            return resultIsNotOk(id.value);
        }

        const expense = Expense.create({
            expenseId: id.value,
            submittedBy: submitter.value,
            amount: input.amount,
            category: input.category,
            description: input.description,
            submittedAt,
        });

        if (!expense.isOk) {
            return resultIsNotOk(expense.value);
        }

        const effect = await saveAndNotify(
            this.deps.expenseRepo,
            this.deps.notificator,
            expense.value,
        );
        if (!effect.isOk) {
            return resultIsNotOk(effect.value);
        }

        return resultIsOk(expense.value);
    }
}
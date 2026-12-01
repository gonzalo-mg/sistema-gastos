import { Expense, ExpenseId } from "@/domain/expense";
import { Result, resultIsOk } from "@/domain/result";

export class ExpensePersistenceInMemory {
    private readonly store = new Map<ExpenseId, Expense>();

    constructor(initialExpenses: readonly Expense[] = []) {
        for (const expense of initialExpenses) {
            this.store.set(expense.getId(), expense)
        }
    }

    async save(expense: Expense): Promise<Result<void, Error>> {
        this.store.set(expense.getId(), expense);
        return resultIsOk(undefined)
    }

    async loadById(id: ExpenseId): Promise<Result<Expense | null, Error>> {
        return resultIsOk(this.store.get(id) ?? null)
    }
}
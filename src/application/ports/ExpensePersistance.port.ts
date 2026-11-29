import { Expense, type ExpenseId } from "@/domain/expense";
import { type Result } from "@/domain/result";

export interface ExpensePersistence {
    save(expense: Expense): Promise<Result<void, Error>>;
    loadById(id: ExpenseId): Promise<Result<Expense, Error>>;
}
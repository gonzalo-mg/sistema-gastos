import { Expense, type ExpenseId } from "@/domain/expense";
import { type Result } from "@/domain/result";

export interface ExpensePersistence {
    save(expense: Expense): Promise<Result<void, Error>>;
    loadById(id: ExpenseId): Promise<Result<Expense, null | Error>>;//null: in case id does not exist on repo / Error: in case repo fails
}